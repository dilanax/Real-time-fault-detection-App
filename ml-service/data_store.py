from __future__ import annotations

import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Any


DEFAULT_DATABASE = Path(__file__).parent / "data" / "vehicle_dtc.sqlite3"
DATABASE_PATH = Path(os.getenv("AUTODIAGNOSE_DTC_DB", str(DEFAULT_DATABASE)))


def _connect() -> sqlite3.Connection:
    if not DATABASE_PATH.is_file():
        raise FileNotFoundError(DATABASE_PATH)
    connection = sqlite3.connect(str(DATABASE_PATH))
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA query_only = ON")
    return connection


def get_vehicle_catalog() -> list[dict[str, Any]]:
    with closing(_connect()) as connection:
        rows = connection.execute(
            """
            SELECT brand, model
            FROM vehicle_dtcs
            GROUP BY brand, model
            ORDER BY brand COLLATE NOCASE, model COLLATE NOCASE
            """
        ).fetchall()

    vehicles: dict[str, list[str]] = {}
    for row in rows:
        vehicles.setdefault(row["brand"], []).append(row["model"])
    return [
        {"brand": brand, "models": models}
        for brand, models in vehicles.items()
    ]


def _decode_record(row: sqlite3.Row) -> dict[str, Any]:
    record = dict(row)
    record["possible_causes"] = json.loads(record["possible_causes"])
    record["recommended_actions"] = json.loads(record["recommended_actions"])
    return record


def get_dtc_codes(
    brand: str | None = None, model: str | None = None
) -> list[dict[str, Any]]:
    filters: list[str] = []
    parameters: list[str] = []
    if brand:
        filters.append("brand = ? COLLATE NOCASE")
        parameters.append(brand)
    if model:
        filters.append("model = ? COLLATE NOCASE")
        parameters.append(model)
    where_clause = f"WHERE {' AND '.join(filters)}" if filters else ""

    with closing(_connect()) as connection:
        rows = connection.execute(
            f"""
            SELECT code, sensor, description, possible_causes, recommended_actions
            FROM vehicle_dtcs
            {where_clause}
            GROUP BY code
            ORDER BY code
            """,
            parameters,
        ).fetchall()
    return [_decode_record(row) for row in rows]


def get_dtc(
    code: str, brand: str | None = None, model: str | None = None
) -> dict[str, Any] | None:
    filters = ["code = ? COLLATE NOCASE"]
    parameters = [code]
    if brand:
        filters.append("brand = ? COLLATE NOCASE")
        parameters.append(brand)
    if model:
        filters.append("model = ? COLLATE NOCASE")
        parameters.append(model)

    with closing(_connect()) as connection:
        row = connection.execute(
            f"""
            SELECT brand, model, code, sensor, description, possible_causes, recommended_actions
            FROM vehicle_dtcs
            WHERE {' AND '.join(filters)}
            ORDER BY brand COLLATE NOCASE, model COLLATE NOCASE
            LIMIT 1
            """,
            parameters,
        ).fetchone()
    return _decode_record(row) if row is not None else None
