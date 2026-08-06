import {Injectable, inject, signal} from '@angular/core';
import {WealthService} from './wealth.service';
import {LedgerService} from './ledger.service';
import {Account, AccountCategory, Transaction} from '../core/models';

@Injectable({
  providedIn: 'root'
})
export class ImportService {
  private wealthService = inject(WealthService);
  private ledgerService = inject(LedgerService);

  pendingCSVText = signal<string | null>(null);

  // Parse standard holdings statements (Zerodha/Groww)
  // Parse standard holdings statements (Zerodha/Groww)
  parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  }

  parseCSV(csvText: string, broker: string, mergeMode: 'Append' | 'UpdateByName'): Account[] {
    const lines = csvText.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    if (lines.length < 2) return [];

    let headerLineIndex = 0;
    let headers = this.parseCSVLine(lines[0]).map(h => h.trim().toLowerCase());

    const isHeader = headers.some(h => 
      h.includes('symbol') || 
      h.includes('name') || 
      h.includes('qty') || 
      h.includes('quantity') || 
      h.includes('average') || 
      h.includes('price')
    );

    if (!isHeader && lines.length > 2) {
      headerLineIndex = 1;
      headers = this.parseCSVLine(lines[1]).map(h => h.trim().toLowerCase());
    }

    let nameIdx = -1;
    let qtyIdx = -1;
    let priceIdx = -1;

    for (let i = 0; i < headers.length; i++) {
      const h = headers[i];
      if (h.includes('symbol') || h.includes('asset name') || h.includes('name') || h.includes('holding') || h.includes('instrument')) {
        nameIdx = i;
      } else if (h.includes('qty') || h.includes('quantity') || h.includes('units') || h.includes('shares')) {
        qtyIdx = i;
      } else if (h.includes('average') || h.includes('avg') || h.includes('price') || h.includes('buy price') || h.includes('cost')) {
        priceIdx = i;
      }
    }

    if (nameIdx === -1) nameIdx = 0;
    if (qtyIdx === -1) qtyIdx = Math.min(1, headers.length - 1);
    if (priceIdx === -1) priceIdx = Math.min(2, headers.length - 1);

    const parsedAccounts: Account[] = [];
    const startIndex = headerLineIndex + 1;

    for (let i = startIndex; i < lines.length; i++) {
      const row = this.parseCSVLine(lines[i]);
      if (row.length <= Math.max(nameIdx, qtyIdx, priceIdx)) continue;

      const rawName = row[nameIdx].replace(/^["']|["']$/g, '');
      const rawQty = parseFloat(row[qtyIdx].replace(/[^\d.-]/g, ''));
      const rawPrice = parseFloat(row[priceIdx].replace(/[^\d.-]/g, ''));

      if (!rawName || isNaN(rawQty) || isNaN(rawPrice)) continue;

      const calculatedBalance = Math.round(rawQty * rawPrice);

      parsedAccounts.push({
        id: `imported-${broker.toLowerCase()}-${Date.now()}-${i}`,
        name: rawName,
        category: 'Investments' as AccountCategory,
        type: 'Holding',
        startingBalance: calculatedBalance
      });
    }

    this.mergeImportedAccounts(parsedAccounts, mergeMode);
    return parsedAccounts;
  }

  // Parse User's transactions CSV format: date,description,amount,currency,type,category,from_account,to_account,notes
  parseTransactionCSV(csvText: string) {
    const cleanText = csvText.replace(/^\uFEFF/, '');
    const lines = cleanText.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    if (lines.length < 2) return null;

    const headers = this.parseCSVLine(lines[0]).map(h => h.trim().toLowerCase());
    const dateIdx = headers.indexOf('date');
    const descIdx = headers.indexOf('description');
    const amtIdx = headers.indexOf('amount');
    const currencyIdx = headers.indexOf('currency');
    const typeIdx = headers.indexOf('type');
    const catIdx = headers.indexOf('category');
    const fromAccIdx = headers.indexOf('from_account');
    const toAccIdx = headers.indexOf('to_account');
    const notesIdx = headers.indexOf('notes');

    const transactions: any[] = [];
    const uniqueAccounts = new Set<string>();
    const uniqueCategories = new Set<string>();

    for (let i = 1; i < lines.length; i++) {
      const row = this.parseCSVLine(lines[i]);
      if (row.length < Math.max(dateIdx, amtIdx, typeIdx)) continue;

      const date = dateIdx !== -1 ? row[dateIdx] : new Date().toISOString().split('T')[0];
      const description = descIdx !== -1 ? row[descIdx] : '';
      const amount = parseFloat(amtIdx !== -1 ? row[amtIdx] : '0') || 0;
      const currency = currencyIdx !== -1 ? row[currencyIdx] : 'INR';
      const type = typeIdx !== -1 ? row[typeIdx].toUpperCase() : 'OUT';
      const category = catIdx !== -1 ? row[catIdx] : 'Other';
      const fromAccount = fromAccIdx !== -1 ? row[fromAccIdx] : '';
      const toAccount = toAccIdx !== -1 ? row[toAccIdx] : '';
      const notes = notesIdx !== -1 ? row[notesIdx] : '';

      transactions.push({
        date,
        description,
        amount,
        currency,
        type,
        category,
        fromAccount,
        toAccount,
        notes
      });

      if (fromAccount) uniqueAccounts.add(fromAccount);
      if (toAccount) uniqueAccounts.add(toAccount);
      if (category) uniqueCategories.add(category);
    }

    return {
      transactions,
      uniqueAccounts: Array.from(uniqueAccounts),
      uniqueCategories: Array.from(uniqueCategories)
    };
  }

  extractUniqueAccountsFromTransactionCSV(csvText: string): string[] {
    const lines = csvText.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    if (lines.length < 2) return [];

    const headers = this.parseCSVLine(lines[0]).map(h => h.trim().toLowerCase());
    const fromAccIdx = headers.indexOf('from_account');
    const toAccIdx = headers.indexOf('to_account');

    if (fromAccIdx === -1 && toAccIdx === -1) return [];

    const uniqueAccounts = new Set<string>();
    const existingNames = new Set(this.wealthService.accounts().map(a => a.name.toLowerCase()));

    for (let i = 1; i < lines.length; i++) {
      const row = this.parseCSVLine(lines[i]);
      
      if (fromAccIdx !== -1 && row.length > fromAccIdx && row[fromAccIdx]) {
        const acc = row[fromAccIdx].replace(/^["']|["']$/g, '');
        if (acc && !existingNames.has(acc.toLowerCase())) {
          uniqueAccounts.add(acc);
        }
      }

      if (toAccIdx !== -1 && row.length > toAccIdx && row[toAccIdx]) {
        const acc = row[toAccIdx].replace(/^["']|["']$/g, '');
        if (acc && !existingNames.has(acc.toLowerCase())) {
          uniqueAccounts.add(acc);
        }
      }
    }

    return Array.from(uniqueAccounts);
  }

  // Import parsed transactions into the database, ignoring skipped accounts
  importTransactionsFromCSV(csvText: string, skippedAccounts: Set<string> = new Set()): number {
    const lines = csvText.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    if (lines.length < 2) return 0;

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const dateIdx = headers.indexOf('date');
    const descIdx = headers.indexOf('description');
    const amtIdx = headers.indexOf('amount');
    const typeIdx = headers.indexOf('type');
    const catIdx = headers.indexOf('category');
    const fromAccIdx = headers.indexOf('from_account');
    const toAccIdx = headers.indexOf('to_account');
    const notesIdx = headers.indexOf('notes');

    let importCount = 0;

    for (let i = 1; i < lines.length; i++) {
      const row = lines[i].split(',').map(item => item.trim());
      if (row.length < Math.max(dateIdx, amtIdx, typeIdx)) continue;

      const dateStr = dateIdx !== -1 ? row[dateIdx] : new Date().toISOString();
      const desc = descIdx !== -1 ? row[descIdx] : '';
      const amount = parseFloat(amtIdx !== -1 ? row[amtIdx] : '0') || 0;
      const typeStr = typeIdx !== -1 ? row[typeIdx].toUpperCase() : 'OUT';
      const category = catIdx !== -1 ? row[catIdx] : 'Other';
      const fromAcc = fromAccIdx !== -1 ? row[fromAccIdx] : '';
      const toAcc = toAccIdx !== -1 ? row[toAccIdx] : '';
      const notes = notesIdx !== -1 ? row[notesIdx] : '';

      let flow: 'Income' | 'Exp.' | 'Transfer' = 'Exp.';
      if (typeStr === 'IN') {
        flow = 'Income';
      } else if (typeStr === 'TRANSFER') {
        flow = 'Transfer';
      }

      const accountSource = flow === 'Income' ? (toAcc || 'Cash') : (fromAcc || 'Cash');
      const transferTo = flow === 'Transfer' ? (toAcc as any) : undefined;

      // Skip transactions associated with deleted/skipped accounts
      if (skippedAccounts.has(accountSource.toLowerCase()) || (transferTo && skippedAccounts.has(transferTo.toLowerCase()))) {
        continue;
      }

      const newTx: Partial<Transaction> = {
        id: `tx-csv-${Date.now()}-${i}`,
        accountSource,
        category,
        subcategory: category,
        note: desc + (notes ? ` (${notes})` : ''),
        amount,
        flowDirection: flow,
        transferTo,
        createdAt: dateStr
      };

      this.ledgerService.addTransaction(newTx);
      importCount++;
    }

    return importCount;
  }

  private mergeImportedAccounts(newAccounts: Account[], mergeMode: 'Append' | 'UpdateByName') {
    const current = [...this.wealthService.accounts()];

    if (mergeMode === 'Append') {
      this.wealthService.accounts.set([...current, ...newAccounts]);
    } else {
      const updatedList = [...current];
      for (const imported of newAccounts) {
        const matchIdx = updatedList.findIndex(a => a.name.toLowerCase() === imported.name.toLowerCase());
        if (matchIdx !== -1) {
          updatedList[matchIdx] = {
            ...updatedList[matchIdx],
            startingBalance: imported.startingBalance
          };
        } else {
          updatedList.push(imported);
        }
      }
      this.wealthService.accounts.set(updatedList);
    }

    this.wealthService.saveUserProfile();
  }
}
