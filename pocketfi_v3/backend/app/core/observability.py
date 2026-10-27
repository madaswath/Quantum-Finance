"""
PocketFi v3 — Production Observability, Metrics & Telemetry
Provides zero-dependency structured logging, privacy scrubbing, Prometheus-compatible
in-memory metrics, health diagnostics, and throttled event logging.
"""

from __future__ import annotations

import contextvars
import enum
import json
import logging
import re
import sys
import threading
import time
from typing import Any, Dict, List, Optional, Tuple

# Context variables for request correlation
ctx_request_id: contextvars.ContextVar[str] = contextvars.ContextVar("ctx_request_id", default="")
ctx_client_ip: contextvars.ContextVar[str] = contextvars.ContextVar("ctx_client_ip", default="")
ctx_user_id: contextvars.ContextVar[str] = contextvars.ContextVar("ctx_user_id", default="")
ctx_route: contextvars.ContextVar[str] = contextvars.ContextVar("ctx_route", default="")


class ErrorCategory(str, enum.Enum):
    AUTH_ERROR = "AUTH_ERROR"
    VALIDATION_ERROR = "VALIDATION_ERROR"
    RATE_LIMIT = "RATE_LIMIT"
    ENTITLEMENT = "ENTITLEMENT"
    DATABASE = "DATABASE"
    REDIS = "REDIS"
    AI_PROVIDER = "AI_PROVIDER"
    CSRF_ERROR = "CSRF_ERROR"
    INTERNAL = "INTERNAL"


# Regex to validate client-supplied X-Request-ID (safe ASCII, bounded length)
_REQUEST_ID_REGEX = re.compile(r"^[a-zA-Z0-9_\-]{1,64}$")

# Patterns for scrubbing sensitive fields from log payloads
_SENSITIVE_KEY_PATTERNS = re.compile(
    r"(password|secret|token|jwt|cookie|authorization|api_key|private_key|pin|otp|cvv|account_number)",
    re.IGNORECASE,
)
_BEARER_PATTERN = re.compile(r"Bearer\s+[A-Za-z0-9_\-\.]+", re.IGNORECASE)
_API_KEY_PATTERN = re.compile(r"\b(gsk_[A-Za-z0-9_\-]+|sk-[A-Za-z0-9_\-]+|AIza[A-Za-z0-9_\-]+)\b")


def validate_request_id(req_id: Optional[str]) -> Optional[str]:
    """Validate that client-supplied Request ID matches safe bounded pattern."""
    if not req_id:
        return None
    req_id = req_id.strip()
    if _REQUEST_ID_REGEX.match(req_id):
        return req_id
    return None


def sanitize_log_data(data: Any) -> Any:
    """Recursively scrub sensitive keys and string patterns from log data structures."""
    if isinstance(data, dict):
        sanitized = {}
        for k, v in data.items():
            if _SENSITIVE_KEY_PATTERNS.search(str(k)):
                sanitized[k] = "[REDACTED]"
            else:
                sanitized[k] = sanitize_log_data(v)
        return sanitized
    elif isinstance(data, list):
        return [sanitize_log_data(item) for item in data]
    elif isinstance(data, str):
        s = _BEARER_PATTERN.sub("Bearer [REDACTED]", data)
        s = _API_KEY_PATTERN.sub("[REDACTED_API_KEY]", s)
        return s
    return data


class StructuredJsonFormatter(logging.Formatter):
    """Production JSON log formatter with request context and sensitive data redaction."""

    def __init__(self, service_name: str = "pocketfi-backend", environment: str = "production"):
        super().__init__()
        self.service_name = service_name
        self.environment = environment

    def format(self, record: logging.LogRecord) -> str:
        log_entry: Dict[str, Any] = {
            "timestamp": self.formatTime(record, "%Y-%m-%dT%H:%M:%S%z") or time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(record.created)),
            "level": record.levelname,
            "logger": record.name,
            "service": self.service_name,
            "environment": self.environment,
            "message": record.getMessage(),
        }

        # Attach request context variables if present
        req_id = ctx_request_id.get("")
        if req_id:
            log_entry["request_id"] = req_id

        route = ctx_route.get("")
        if route:
            log_entry["route"] = route

        # Extra attributes passed to logger
        if hasattr(record, "duration_ms"):
            log_entry["duration_ms"] = getattr(record, "duration_ms")
        if hasattr(record, "status_code"):
            log_entry["status_code"] = getattr(record, "status_code")
        if hasattr(record, "method"):
            log_entry["method"] = getattr(record, "method")
        if hasattr(record, "error_category"):
            log_entry["error_category"] = getattr(record, "error_category")
        if hasattr(record, "extra_fields"):
            log_entry.update(sanitize_log_data(getattr(record, "extra_fields")))

        if record.exc_info:
            log_entry["exception"] = self.formatException(record.exc_info)

        return json.dumps(log_entry, default=str)


# ---------------------------------------------------------------------------
# Throttled Logger for Infrastructure / Dependency Fallbacks
# ---------------------------------------------------------------------------
class ThrottledStateLogger:
    """
    Logs state transitions immediately (e.g. Redis OK -> Degraded),
    and throttles continuous repeated warnings during sustained outages
    to prevent log storms.
    """

    def __init__(self, logger: logging.Logger, throttle_interval_sec: float = 60.0):
        self.logger = logger
        self.throttle_interval_sec = throttle_interval_sec
        self._lock = threading.Lock()
        self._last_state: Dict[str, str] = {}
        self._last_logged_time: Dict[str, float] = {}

    def log_transition_or_throttle(
        self,
        component: str,
        current_state: str,
        message: str,
        level: int = logging.WARNING,
        *args,
        **kwargs,
    ) -> None:
        now = time.time()
        with self._lock:
            prev_state = self._last_state.get(component)
            last_time = self._last_logged_time.get(component, 0.0)

            is_state_change = prev_state != current_state
            is_interval_elapsed = (now - last_time) >= self.throttle_interval_sec

            if is_state_change or is_interval_elapsed:
                self._last_state[component] = current_state
                self._last_logged_time[component] = now
                self.logger.log(level, f"[{component.upper()}] {message}", *args, **kwargs)


# ---------------------------------------------------------------------------
# Zero-Dependency Prometheus Metrics Registry
# ---------------------------------------------------------------------------
class PocketFiMetricsRegistry:
    """
    Thread-safe in-memory Prometheus-compatible metrics collector.
    Supports Counters, Gauges, and Histograms without requiring heavy external dependencies.
    """

    def __init__(self):
        self._lock = threading.Lock()
        # Counters: {(metric_name, (label_key, label_val)...): count}
        self._counters: Dict[Tuple[str, Tuple[Tuple[str, str], ...]], float] = {}
        # Gauges: {(metric_name, (label_key, label_val)...): value}
        self._gauges: Dict[Tuple[str, Tuple[Tuple[str, str], ...]], float] = {}
        # Histograms: {(metric_name, (label_key, label_val)...): {"count": n, "sum": s, "buckets": {le: count}}}
        self._histograms: Dict[Tuple[str, Tuple[Tuple[str, str], ...]], Dict[str, Any]] = {}
        
        # Default histogram latency buckets (in seconds)
        self._default_latency_buckets = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0]

    def _labels_key(self, labels: Dict[str, str]) -> Tuple[Tuple[str, str], ...]:
        return tuple(sorted((str(k), str(v)) for k, v in labels.items()))

    def inc_counter(self, name: str, value: float = 1.0, labels: Optional[Dict[str, str]] = None) -> None:
        key = (name, self._labels_key(labels or {}))
        with self._lock:
            self._counters[key] = self._counters.get(key, 0.0) + value

    def set_gauge(self, name: str, value: float, labels: Optional[Dict[str, str]] = None) -> None:
        key = (name, self._labels_key(labels or {}))
        with self._lock:
            self._gauges[key] = float(value)

    def inc_gauge(self, name: str, value: float = 1.0, labels: Optional[Dict[str, str]] = None) -> None:
        key = (name, self._labels_key(labels or {}))
        with self._lock:
            self._gauges[key] = self._gauges.get(key, 0.0) + value

    def dec_gauge(self, name: str, value: float = 1.0, labels: Optional[Dict[str, str]] = None) -> None:
        key = (name, self._labels_key(labels or {}))
        with self._lock:
            self._gauges[key] = self._gauges.get(key, 0.0) - value

    def observe_histogram(
        self,
        name: str,
        value: float,
        labels: Optional[Dict[str, str]] = None,
        buckets: Optional[List[float]] = None,
    ) -> None:
        le_buckets = buckets or self._default_latency_buckets
        key = (name, self._labels_key(labels or {}))
        with self._lock:
            if key not in self._histograms:
                self._histograms[key] = {
                    "count": 0,
                    "sum": 0.0,
                    "buckets": {le: 0 for le in le_buckets},
                }
            entry = self._histograms[key]
            entry["count"] += 1
            entry["sum"] += float(value)
            for le in le_buckets:
                if value <= le:
                    entry["buckets"][le] += 1

    def reset_metrics(self) -> None:
        """Reset all metrics (primarily for test isolation)."""
        with self._lock:
            self._counters.clear()
            self._gauges.clear()
            self._histograms.clear()

    def generate_prometheus_exposition(self) -> str:
        """Generate Prometheus plaintext exposition format."""
        lines: List[str] = []
        with self._lock:
            # 1. Output Counters
            seen_counter_names = set()
            for (name, labels_tuple), val in self._counters.items():
                if name not in seen_counter_names:
                    lines.append(f"# TYPE {name} counter")
                    seen_counter_names.add(name)
                lbl_str = ",".join(f'{k}="{v}"' for k, v in labels_tuple)
                lbl_formatted = f"{{{lbl_str}}}" if lbl_str else ""
                lines.append(f"{name}{lbl_formatted} {val}")

            # 2. Output Gauges
            seen_gauge_names = set()
            for (name, labels_tuple), val in self._gauges.items():
                if name not in seen_gauge_names:
                    lines.append(f"# TYPE {name} gauge")
                    seen_gauge_names.add(name)
                lbl_str = ",".join(f'{k}="{v}"' for k, v in labels_tuple)
                lbl_formatted = f"{{{lbl_str}}}" if lbl_str else ""
                lines.append(f"{name}{lbl_formatted} {val}")

            # 3. Output Histograms
            seen_hist_names = set()
            for (name, labels_tuple), data in self._histograms.items():
                if name not in seen_hist_names:
                    lines.append(f"# TYPE {name} histogram")
                    seen_hist_names.add(name)
                
                base_labels = dict(labels_tuple)
                # Buckets
                cum_count = 0
                for le, b_count in sorted(data["buckets"].items(), key=lambda x: float(x[0])):
                    cum_count += b_count
                    b_lbls = {**base_labels, "le": str(le)}
                    lbl_str = ",".join(f'{k}="{v}"' for k, v in sorted(b_lbls.items()))
                    lines.append(f"{name}_bucket{{{lbl_str}}} {cum_count}")
                
                # +Inf bucket
                inf_lbls = {**base_labels, "le": "+Inf"}
                lbl_str = ",".join(f'{k}="{v}"' for k, v in sorted(inf_lbls.items()))
                lines.append(f"{name}_bucket{{{lbl_str}}} {data['count']}")

                # Sum & Count
                sum_lbl_str = ",".join(f'{k}="{v}"' for k, v in labels_tuple)
                sum_formatted = f"{{{sum_lbl_str}}}" if sum_lbl_str else ""
                lines.append(f"{name}_sum{sum_formatted} {data['sum']}")
                lines.append(f"{name}_count{sum_formatted} {data['count']}")

        return "\n".join(lines) + "\n"


# Global singleton registry & throttler
metrics_registry = PocketFiMetricsRegistry()
infra_throttled_logger = ThrottledStateLogger(logging.getLogger("pocketfi.infrastructure"), throttle_interval_sec=60.0)


def setup_logging(log_level: str = "INFO", log_format: str = "text", environment: str = "development") -> None:
    """Configure root and application loggers."""
    root_logger = logging.getLogger()
    level = getattr(logging, log_level.upper(), logging.INFO)
    root_logger.setLevel(level)

    # Remove existing handlers to avoid duplicate log lines
    for handler in list(root_logger.handlers):
        root_logger.removeHandler(handler)

    handler = logging.StreamHandler(sys.stdout)
    handler.setLevel(level)

    if log_format.lower() == "json" or environment.lower() in ("production", "prod"):
        formatter = StructuredJsonFormatter(service_name="pocketfi-backend", environment=environment)
    else:
        formatter = logging.Formatter(
            fmt="%(asctime)s [%(levelname)s] [%(name)s] %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )

    handler.setFormatter(formatter)
    root_logger.addHandler(handler)
