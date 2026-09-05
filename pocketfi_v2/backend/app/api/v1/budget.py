from typing import List, Optional
from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, extract
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.finance import Budget, RecurringEntry, CustomCategory, TaxonomyOverride, BudgetRule, Transaction, Account
from app.schemas.finance import (
    BudgetBase, BudgetResponse,
    RecurringEntryBase, RecurringEntryResponse,
    CustomCategoryBase, CustomCategoryResponse,
    TaxonomyOverrideBase, TaxonomyOverrideResponse,
    BudgetRuleBase, BudgetRuleResponse,
    BudgetSuggestionResponse
)

router = APIRouter(prefix="/budget", tags=["Budgeting & Advanced Rules"])

# --- Main Category Budgets ---
@router.get("", response_model=List[BudgetResponse])
def list_budgets(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    budgets = db.query(Budget).filter(Budget.user_id == user_id).all()
    
    # Calculate actual spent for current month per category
    today = date.today()
    current_month_spent = db.query(
        Transaction.category,
        func.sum(Transaction.amount).label("total")
    ).filter(
        Transaction.user_id == user_id,
        Transaction.type == "expense",
        extract("month", Transaction.transaction_date) == today.month,
        extract("year", Transaction.transaction_date) == today.year,
    ).group_by(Transaction.category).all()
    
    spent_map = {row.category: float(row.total) for row in current_month_spent}

    results = []
    for b in budgets:
        results.append(BudgetResponse(
            id=b.id,
            user_id=b.user_id,
            category=b.category,
            allocated_amount=float(b.allocated_amount),
            spent_amount=spent_map.get(b.category, 0.0),
            created_at=b.created_at
        ))
    return results

@router.post("", response_model=BudgetResponse)
def upsert_budget(
    payload: BudgetBase,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    budget = db.query(Budget).filter(Budget.user_id == user_id, Budget.category == payload.category).first()
    if budget:
        budget.allocated_amount = payload.allocated_amount
    else:
        budget = Budget(
            user_id=user_id,
            category=payload.category,
            allocated_amount=payload.allocated_amount
        )
        db.add(budget)
    db.commit()
    db.refresh(budget)
    return BudgetResponse(
        id=budget.id,
        user_id=budget.user_id,
        category=budget.category,
        allocated_amount=float(budget.allocated_amount),
        spent_amount=0.0,
        created_at=budget.created_at
    )

@router.delete("/{id}")
def delete_budget(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    budget = db.query(Budget).filter(Budget.id == id, Budget.user_id == user_id).first()
    if not budget:
        raise HTTPException(status_code=404, detail="Budget limit record not found")
    db.delete(budget)
    db.commit()
    return {"message": "Budget limit deleted", "status": "success"}

# --- 50/30/20 Smart Budget Suggestions ---
@router.get("/suggestions", response_model=BudgetSuggestionResponse)
def get_budget_suggestions(
    monthly_income: float = Query(350000.0, ge=0.0),
    current_user: dict = Depends(get_current_user)
):
    needs = round(monthly_income * 0.50, 2)
    wants = round(monthly_income * 0.30, 2)
    savings = round(monthly_income * 0.20, 2)

    suggestions = [
        {"category": "Food & Dining", "recommended_amount": round(needs * 0.30, 2), "rule_bucket": "Needs (50%)"},
        {"category": "Household & Rent", "recommended_amount": round(needs * 0.45, 2), "rule_bucket": "Needs (50%)"},
        {"category": "Transport", "recommended_amount": round(needs * 0.15, 2), "rule_bucket": "Needs (50%)"},
        {"category": "Health & Medical", "recommended_amount": round(needs * 0.10, 2), "rule_bucket": "Needs (50%)"},
        {"category": "Social Life & Vacation", "recommended_amount": round(wants * 0.50, 2), "rule_bucket": "Wants (30%)"},
        {"category": "Apparel & Shopping", "recommended_amount": round(wants * 0.50, 2), "rule_bucket": "Wants (30%)"},
        {"category": "Investments & SIP", "recommended_amount": savings, "rule_bucket": "Savings & Debt (20%)"},
    ]

    return BudgetSuggestionResponse(
        monthly_income=monthly_income,
        needs_50=needs,
        wants_30=wants,
        savings_20=savings,
        category_suggestions=suggestions,
        total_suggested_monthly_budget=round(needs + wants + savings, 2),
        categories=suggestions
    )

# --- Sub-Tab Section 1: Recurring Entries ---

def _serialize_recurring(entry: RecurringEntry, db: Session) -> RecurringEntryResponse:
    account_name = None
    if entry.account_id:
        acc = db.query(Account).filter(Account.id == entry.account_id).first()
        account_name = acc.name if acc else None
    return RecurringEntryResponse(
        id=entry.id,
        user_id=entry.user_id,
        type=entry.type,
        title=entry.title,
        amount=float(entry.amount),
        category=entry.category,
        frequency=entry.frequency,
        next_due_date=entry.next_due_date,
        account_id=entry.account_id,
        account_name=account_name,
        created_at=entry.created_at,
    )


@router.get("/recurring", response_model=List[RecurringEntryResponse])
def list_recurring_entries(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    entries = db.query(RecurringEntry).filter(RecurringEntry.user_id == user_id).order_by(RecurringEntry.next_due_date.asc()).all()
    return [_serialize_recurring(entry, db) for entry in entries]

@router.post("/recurring", response_model=RecurringEntryResponse)
def create_recurring_entry(
    payload: RecurringEntryBase,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    if payload.account_id:
        acc = db.query(Account).filter(Account.id == payload.account_id, Account.user_id == user_id).first()
        if not acc:
            raise HTTPException(status_code=400, detail="Selected account not found")
    entry = RecurringEntry(
        user_id=user_id,
        type=payload.type,
        title=payload.title,
        amount=payload.amount,
        category=payload.category,
        frequency=payload.frequency,
        next_due_date=payload.next_due_date,
        account_id=payload.account_id,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return _serialize_recurring(entry, db)

@router.delete("/recurring/{id}")
def delete_recurring_entry(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    entry = db.query(RecurringEntry).filter(RecurringEntry.id == id, RecurringEntry.user_id == user_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Recurring entry not found")
    db.delete(entry)
    db.commit()
    return {"message": "Recurring entry deleted", "status": "success"}

# --- Sub-Tab Section 2: Custom Categories ---
@router.get("/custom-categories", response_model=List[CustomCategoryResponse])
def list_custom_categories(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    return db.query(CustomCategory).filter(CustomCategory.user_id == user_id).all()

@router.post("/custom-categories", response_model=CustomCategoryResponse)
def create_custom_category(
    payload: CustomCategoryBase,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    cat = CustomCategory(
        user_id=user_id,
        type=payload.type,
        main_category=payload.main_category,
        subcategory=payload.subcategory,
        color=payload.color
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat

@router.put("/custom-categories/{id}", response_model=CustomCategoryResponse)
def update_custom_category(
    id: str,
    payload: CustomCategoryBase,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    cat = db.query(CustomCategory).filter(CustomCategory.id == id, CustomCategory.user_id == user_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Custom category not found")
    cat.type = payload.type
    cat.main_category = payload.main_category.strip()
    cat.subcategory = payload.subcategory.strip() if payload.subcategory else None
    if payload.color is not None:
        cat.color = payload.color
    db.commit()
    db.refresh(cat)
    return cat

@router.delete("/custom-categories/{id}")
def delete_custom_category(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    cat = db.query(CustomCategory).filter(CustomCategory.id == id, CustomCategory.user_id == user_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Custom category not found")
    db.delete(cat)
    db.commit()
    return {"message": "Custom category deleted", "status": "success"}

# --- Taxonomy overrides (hide / rename / add system categories) ---
@router.get("/taxonomy-overrides", response_model=List[TaxonomyOverrideResponse])
def list_taxonomy_overrides(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    return db.query(TaxonomyOverride).filter(TaxonomyOverride.user_id == user_id).all()

@router.post("/taxonomy-overrides", response_model=TaxonomyOverrideResponse)
def create_taxonomy_override(
    payload: TaxonomyOverrideBase,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    row = TaxonomyOverride(
        user_id=user_id,
        category_type=payload.category_type,
        main_key=payload.main_key.strip(),
        subcategory=payload.subcategory.strip() if payload.subcategory else None,
        operation=payload.operation,
        value=payload.value.strip() if payload.value else None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row

@router.put("/taxonomy-overrides/{id}", response_model=TaxonomyOverrideResponse)
def update_taxonomy_override(
    id: str,
    payload: TaxonomyOverrideBase,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    row = db.query(TaxonomyOverride).filter(TaxonomyOverride.id == id, TaxonomyOverride.user_id == user_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Taxonomy override not found")
    row.category_type = payload.category_type
    row.main_key = payload.main_key.strip()
    row.subcategory = payload.subcategory.strip() if payload.subcategory else None
    row.operation = payload.operation
    row.value = payload.value.strip() if payload.value else None
    db.commit()
    db.refresh(row)
    return row

@router.delete("/taxonomy-overrides/{id}")
def delete_taxonomy_override(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    row = db.query(TaxonomyOverride).filter(TaxonomyOverride.id == id, TaxonomyOverride.user_id == user_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Taxonomy override not found")
    db.delete(row)
    db.commit()
    return {"message": "Taxonomy override removed", "status": "success"}

# --- Sub-Tab Section 3: Budget Rules & Exemptions ---
@router.get("/rules", response_model=List[BudgetRuleResponse])
def list_budget_rules(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    return db.query(BudgetRule).filter(BudgetRule.user_id == user_id).all()

@router.post("/rules", response_model=BudgetRuleResponse)
def create_budget_rule(
    payload: BudgetRuleBase,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    rule = BudgetRule(
        user_id=user_id,
        type=payload.type,
        category=payload.category,
        reason=payload.reason
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule
