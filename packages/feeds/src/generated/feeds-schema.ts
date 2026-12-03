/* eslint-disable */
// GENERADO por packages/feeds/scripts/codegen.mjs desde schema/feeds-v1.schema.json.
// No editar a mano: corre `pnpm --filter @asteby/metacore-feeds codegen`.
export const FEEDS_V1_SCHEMA = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://asteby.com/schemas/feeds/v1.schema.json",
  "title": "FeedsV1Contract",
  "description": "Metacore Feeds v1 contract aligned with metacore-kernel/manifest/v3 (FeedSpec) and metacore-kernel/feeds (FeedRun, RunPlan, GuardResult, Breach).",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "spec": {
      "$ref": "#/$defs/FeedSpec"
    },
    "run": {
      "$ref": "#/$defs/FeedRun"
    },
    "plan": {
      "$ref": "#/$defs/RunPlan"
    },
    "guards": {
      "$ref": "#/$defs/GuardResult"
    },
    "breach": {
      "$ref": "#/$defs/Breach"
    },
    "columnPreview": {
      "$ref": "#/$defs/ColumnPreview"
    }
  },
  "$defs": {
    "CaptorKind": {
      "type": "string",
      "enum": [
        "upload",
        "email_inbox",
        "http_pull",
        "sftp_pull",
        "drive_pull"
      ]
    },
    "FeedFormat": {
      "type": "string",
      "enum": [
        "auto",
        "csv",
        "xlsx",
        "numbers"
      ]
    },
    "MissingSKUPolicy": {
      "type": "string",
      "enum": [
        "ignore",
        "zero"
      ]
    },
    "GuardAction": {
      "type": "string",
      "enum": [
        "review",
        "stop",
        "apply"
      ]
    },
    "OnMissingPolicy": {
      "type": "string",
      "enum": [
        "notify",
        "ignore",
        "fail"
      ]
    },
    "RunState": {
      "type": "string",
      "enum": [
        "dry_run",
        "pending",
        "running",
        "review",
        "applied",
        "skipped",
        "stopped",
        "rejected",
        "failed"
      ]
    },
    "FeedCaptor": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "kind"
      ],
      "properties": {
        "kind": {
          "$ref": "#/$defs/CaptorKind"
        },
        "match": {
          "type": "string"
        },
        "format": {
          "$ref": "#/$defs/FeedFormat"
        },
        "connector_ref": {
          "type": "string"
        },
        "config": {
          "type": "object",
          "additionalProperties": true
        }
      }
    },
    "FeedProfile": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "ref"
      ],
      "properties": {
        "ref": {
          "type": "string",
          "minLength": 1
        },
        "overrides": {
          "type": "object",
          "additionalProperties": true
        }
      }
    },
    "FeedSink": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "kind"
      ],
      "properties": {
        "kind": {
          "type": "string",
          "minLength": 1
        },
        "mode": {
          "type": "string"
        },
        "missing_sku": {
          "$ref": "#/$defs/MissingSKUPolicy"
        },
        "reason": {
          "type": "string"
        },
        "warehouses": {
          "type": "object",
          "additionalProperties": {
            "type": "string"
          }
        },
        "config": {
          "type": "object",
          "additionalProperties": true
        }
      }
    },
    "FeedGuards": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "max_changed_pct": {
          "type": "number",
          "minimum": 0,
          "maximum": 100
        },
        "max_unknown_sku_pct": {
          "type": "number",
          "minimum": 0,
          "maximum": 100
        },
        "max_error_cell_pct": {
          "type": "number",
          "minimum": 0,
          "maximum": 100
        },
        "on_breach": {
          "$ref": "#/$defs/GuardAction"
        }
      }
    },
    "FeedSchedule": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "cron"
      ],
      "properties": {
        "cron": {
          "type": "string",
          "minLength": 1
        },
        "tz": {
          "type": "string"
        },
        "on_missing": {
          "$ref": "#/$defs/OnMissingPolicy"
        }
      }
    },
    "FeedSpec": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "key",
        "captor",
        "profile",
        "sink"
      ],
      "properties": {
        "key": {
          "type": "string",
          "minLength": 1
        },
        "label": {
          "type": "string"
        },
        "captor": {
          "$ref": "#/$defs/FeedCaptor"
        },
        "profile": {
          "$ref": "#/$defs/FeedProfile"
        },
        "sink": {
          "$ref": "#/$defs/FeedSink"
        },
        "guards": {
          "$ref": "#/$defs/FeedGuards"
        },
        "schedule": {
          "$ref": "#/$defs/FeedSchedule"
        }
      }
    },
    "RowIssue": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "row",
        "code",
        "message"
      ],
      "properties": {
        "row": {
          "type": "integer"
        },
        "column": {
          "type": "string"
        },
        "code": {
          "type": "string"
        },
        "message": {
          "type": "string"
        }
      }
    },
    "SinkChange": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "key",
        "action"
      ],
      "properties": {
        "key": {
          "type": "string"
        },
        "action": {
          "type": "string"
        },
        "warehouse": {
          "type": "string"
        },
        "field": {
          "type": "string"
        },
        "old": {},
        "new": {},
        "delta": {
          "type": "number"
        },
        "reason": {
          "type": "string"
        },
        "meta": {
          "type": "object",
          "additionalProperties": true
        }
      }
    },
    "SinkPlan": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "kind",
        "total_rows",
        "changed_rows",
        "unchanged_rows"
      ],
      "properties": {
        "kind": {
          "type": "string"
        },
        "total_rows": {
          "type": "integer"
        },
        "changed_rows": {
          "type": "integer"
        },
        "unchanged_rows": {
          "type": "integer"
        },
        "unknown_skus": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "missing_skus": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "changes": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/SinkChange"
          }
        },
        "summary": {
          "type": "object",
          "additionalProperties": true
        },
        "plan_hash": {
          "type": "string"
        }
      }
    },
    "SinkResult": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "applied",
        "skipped"
      ],
      "properties": {
        "applied": {
          "type": "integer"
        },
        "skipped": {
          "type": "integer"
        },
        "failed": {
          "type": "integer"
        },
        "ref_ids": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "summary": {
          "type": "object",
          "additionalProperties": true
        }
      }
    },
    "GuardMetrics": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "total_rows",
        "changed_rows",
        "unknown_sku_rows",
        "error_cell_rows",
        "changed_pct",
        "unknown_sku_pct",
        "error_cell_pct"
      ],
      "properties": {
        "total_rows": {
          "type": "integer"
        },
        "changed_rows": {
          "type": "integer"
        },
        "unknown_sku_rows": {
          "type": "integer"
        },
        "error_cell_rows": {
          "type": "integer"
        },
        "changed_pct": {
          "type": "number"
        },
        "unknown_sku_pct": {
          "type": "number"
        },
        "error_cell_pct": {
          "type": "number"
        }
      }
    },
    "Breach": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "code",
        "guard",
        "actual",
        "limit"
      ],
      "properties": {
        "code": {
          "type": "string"
        },
        "guard": {
          "type": "string"
        },
        "actual": {
          "type": "number"
        },
        "limit": {
          "type": "number"
        },
        "message": {
          "type": "string"
        }
      }
    },
    "GuardResult": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "passed",
        "action",
        "metrics"
      ],
      "properties": {
        "passed": {
          "type": "boolean"
        },
        "action": {
          "$ref": "#/$defs/GuardAction"
        },
        "metrics": {
          "$ref": "#/$defs/GuardMetrics"
        },
        "breaches": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/Breach"
          }
        }
      }
    },
    "RunPlan": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "profile",
        "row_count",
        "valid_rows",
        "invalid_rows",
        "duplicate_rows"
      ],
      "properties": {
        "profile": {
          "type": "string"
        },
        "profile_version": {
          "type": "string"
        },
        "profile_hash": {
          "type": "string"
        },
        "overrides_hash": {
          "type": "string"
        },
        "input_hash": {
          "type": "string"
        },
        "headers": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "row_count": {
          "type": "integer"
        },
        "valid_rows": {
          "type": "integer"
        },
        "invalid_rows": {
          "type": "integer"
        },
        "duplicate_rows": {
          "type": "integer"
        },
        "issues": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/RowIssue"
          }
        },
        "sink_plan": {
          "$ref": "#/$defs/SinkPlan"
        },
        "guards": {
          "$ref": "#/$defs/GuardResult"
        }
      }
    },
    "ReviewDecision": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "approve"
      ],
      "properties": {
        "approve": {
          "type": "boolean"
        },
        "actor": {
          "type": "string"
        },
        "reason": {
          "type": "string"
        },
        "decided_at": {
          "type": "string"
        }
      }
    },
    "Reversal": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "state",
        "started_at"
      ],
      "properties": {
        "state": {
          "type": "string"
        },
        "actor": {
          "type": "string"
        },
        "notes": {
          "type": "string"
        },
        "started_at": {
          "type": "string"
        },
        "finished_at": {
          "type": "string"
        },
        "result": {
          "$ref": "#/$defs/SinkResult"
        },
        "error": {
          "type": "string"
        }
      }
    },
    "FeedRun": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "org",
        "feed_key",
        "state",
        "dry_run",
        "created_at"
      ],
      "properties": {
        "id": {
          "type": "string"
        },
        "org": {
          "type": "string"
        },
        "feed_key": {
          "type": "string"
        },
        "actor": {
          "type": "string"
        },
        "state": {
          "$ref": "#/$defs/RunState"
        },
        "dry_run": {
          "type": "boolean"
        },
        "idempotency_key": {
          "type": "string"
        },
        "fingerprint": {
          "type": "string"
        },
        "profile_hash": {
          "type": "string"
        },
        "artifact_name": {
          "type": "string"
        },
        "artifact_at": {
          "type": "string"
        },
        "replay_of": {
          "type": "string"
        },
        "plan": {
          "$ref": "#/$defs/RunPlan"
        },
        "result": {
          "$ref": "#/$defs/SinkResult"
        },
        "reversal": {
          "$ref": "#/$defs/Reversal"
        },
        "decision": {
          "$ref": "#/$defs/ReviewDecision"
        },
        "error": {
          "type": "string"
        },
        "error_code": {
          "type": "string"
        },
        "error_params": {
          "type": "object",
          "additionalProperties": true
        },
        "created_at": {
          "type": "string"
        },
        "started_at": {
          "type": "string"
        },
        "finished_at": {
          "type": "string"
        }
      }
    },
    "ColumnPreview": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "headers",
        "rows"
      ],
      "properties": {
        "name": {
          "type": "string"
        },
        "format": {
          "$ref": "#/$defs/FeedFormat"
        },
        "headers": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "rows": {
          "type": "array",
          "items": {
            "type": "array",
            "items": {
              "type": "string"
            }
          }
        },
        "total_rows": {
          "type": "integer"
        }
      }
    }
  }
} as const
