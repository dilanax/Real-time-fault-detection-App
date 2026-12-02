from __future__ import annotations

import argparse
import json
import re
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Any

from openpyxl import load_workbook


SHEET_NAMES = {
    "vehicles": "Vehicle List",
    "vehicle_dtcs": "Vehicle DTC Database",
    "dtcs": "Original DTC Database",
}
HEADER_ALIASES = {
    "brand": {"vehiclebrand", "brand", "make"},
    "model": {"vehiclemodel", "model"},
    "sensor": {"sensor"},
    "code": {"dtccode", "code", "dtc"},
    "description": {"faultdescription", "description"},
    "causes": {"possiblecauses", "causes"},
    "actions": {"recommendedactions", "actions"},
}
LIST_NUMBER = re.compile(r"^\s*\d+\s*[.)-]\s*")


def _header_key(value: Any) -> str:
    return re.sub(r"[^a-z0-9]", "", str(value).lower())


def _read_records(sheet, required: set[str]) -> list[dict[str, Any]]:
    rows = sheet.iter_rows(values_only=True)
    raw_headers = next(rows, None)
    if raw_headers is None:
        raise ValueError(f"Worksheet {sheet.title!r} is empty")

    headers: dict[str, int] = {}
    normalized_aliases = {
        key: {_header_key(alias) for alias in aliases}
        for key, aliases in HEADER_ALIASES.items()
    }
    for index, value in enumerate(raw_headers):
        key = _header_key(value)
        for canonical, aliases in normalized_aliases.items():
            if key in aliases:
                headers[canonical] = index

    missing = required - headers.keys()
    if missing:
        raise ValueError(
            f"Worksheet {sheet.title!r} is missing required columns: {', '.join(sorted(missing))}"
        )

    records: list[dict[str, Any]] = []
    for row in rows:
        if not any(value is not None for value in row):
            continue
        record: dict[str, Any] = {}
        for key in required:
            value = row[headers[key]] if headers[key] < len(row) else None
            record[key] = value
        records.append(record)
    return records


def _text(value: Any, label: str, row_number: int) -> str:
    if value is None or not str(value).strip():
        raise ValueError(f"Row {row_number} has an empty {label}")
    return str(value).strip()


def _items(value: Any, label: str, row_number: int) -> list[str]:
    if value is None:
        return []
    if isinstance(value, (list, tuple)):
        lines = [str(item) for item in value]
    else:
        lines = str(value).splitlines()
    result = [LIST_NUMBER.sub("", line).strip() for line in lines]
    result = [item for item in result if item]
    if not result:
        raise ValueError(f"Row {row_number} has no {label}")
    return result


def _load_rows(workbook_path: Path) -> tuple[list[dict[str, Any]], list[dict[str, str]]]:
    workbook = load_workbook(workbook_path, read_only=True, data_only=True)
    missing_sheets = set(SHEET_NAMES.values()) - set(workbook.sheetnames)
    if missing_sheets:
        raise ValueError(f"Workbook is missing worksheets: {', '.join(sorted(missing_sheets))}")

    vehicles = _read_records(
        workbook[SHEET_NAMES["vehicles"]], {"brand", "model"}
    )
    vehicle_dtcs = _read_records(
        workbook[SHEET_NAMES["vehicle_dtcs"]],
        {"brand", "model", "sensor", "code", "description", "causes", "actions"},
    )
    original_dtcs = _read_records(
        workbook[SHEET_NAMES["dtcs"]],
        {"sensor", "code", "description", "causes", "actions"},
    )
    workbook.close()

    vehicle_rows = [
        {
            "brand": _text(row["brand"], "vehicle brand", index),
            "model": _text(row["model"], "vehicle model", index),
        }
        for index, row in enumerate(vehicles, start=2)
    ]
    if len({(row["brand"].casefold(), row["model"].casefold()) for row in vehicle_rows}) != len(
        vehicle_rows
    ):
        raise ValueError("Vehicle List contains duplicate brand/model entries")

    dtc_rows: list[dict[str, Any]] = []
    for index, row in enumerate(vehicle_dtcs, start=2):
        code = _text(row["code"], "DTC code", index).upper()
        if not re.fullmatch(r"[PBCU][0-3][0-9A-F]{3}", code):
            raise ValueError(f"Row {index} contains invalid OBD-II code {code!r}")
        dtc_rows.append(
            {
                "brand": _text(row["brand"], "vehicle brand", index),
                "model": _text(row["model"], "vehicle model", index),
                "sensor": _text(row["sensor"], "sensor", index),
                "code": code,
                "description": _text(row["description"], "description", index),
                "possible_causes": _items(row["causes"], "possible causes", index),
                "recommended_actions": _items(row["actions"], "recommended actions", index),
            }
        )

    vehicle_set = {(row["brand"].casefold(), row["model"].casefold()) for row in vehicle_rows}
    dtc_vehicle_set = {
        (row["brand"].casefold(), row["model"].casefold()) for row in dtc_rows
    }
    if vehicle_set != dtc_vehicle_set:
        raise ValueError("Vehicle List and Vehicle DTC Database contain different vehicle sets")

    unique_keys = {
        (row["brand"].casefold(), row["model"].casefold(), row["code"]) for row in dtc_rows
    }
    if len(unique_keys) != len(dtc_rows):
        raise ValueError("Vehicle DTC Database contains duplicate vehicle/DTC records")

    original_codes = {
        _text(row["code"], "DTC code", index).upper()
        for index, row in enumerate(original_dtcs, start=2)
    }
    row_codes = {row["code"] for row in dtc_rows}
    if original_codes != row_codes:
        raise ValueError("Original DTC Database and Vehicle DTC Database contain different codes")

    return dtc_rows, vehicle_rows


def convert_workbook(workbook_path: Path, output_dir: Path) -> dict[str, int]:
    dtc_rows, vehicle_rows = _load_rows(workbook_path)
    output_dir.mkdir(parents=True, exist_ok=True)

    json_path = output_dir / "dtc_records.json"
    json_path.write_text(json.dumps(dtc_rows, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    vehicles_path = output_dir / "vehicles.json"
    vehicles_path.write_text(
        json.dumps(vehicle_rows, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    database_path = output_dir / "vehicle_dtc.sqlite3"
    with closing(sqlite3.connect(database_path)) as connection, connection:
        connection.execute("DROP TABLE IF EXISTS vehicle_dtcs")
        connection.execute(
            """
            CREATE TABLE vehicle_dtcs (
                brand TEXT NOT NULL,
                model TEXT NOT NULL,
                sensor TEXT NOT NULL,
                code TEXT NOT NULL,
                description TEXT NOT NULL,
                possible_causes TEXT NOT NULL,
                recommended_actions TEXT NOT NULL,
                PRIMARY KEY (brand, model, code)
            )
            """
        )
        connection.executemany(
            """
            INSERT INTO vehicle_dtcs
                (brand, model, sensor, code, description, possible_causes, recommended_actions)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    row["brand"],
                    row["model"],
                    row["sensor"],
                    row["code"],
                    row["description"],
                    json.dumps(row["possible_causes"], ensure_ascii=False),
                    json.dumps(row["recommended_actions"], ensure_ascii=False),
                )
                for row in dtc_rows
            ],
        )
        connection.execute(
            "CREATE INDEX IF NOT EXISTS idx_vehicle_dtcs_code ON vehicle_dtcs(code)"
        )
        connection.commit()

    return {"vehicles": len(vehicle_rows), "vehicle_dtc_records": len(dtc_rows)}


def main() -> None:
    parser = argparse.ArgumentParser(description="Import the supplied vehicle/DTC Excel workbook.")
    parser.add_argument("workbook", type=Path, help="Path to Engine_Sensor_Vehicles_Expanded.xlsx")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path(__file__).parent / "data",
        help="Directory for JSON and SQLite outputs",
    )
    args = parser.parse_args()
    if not args.workbook.is_file():
        parser.error(f"Workbook not found: {args.workbook}")
    summary = convert_workbook(args.workbook, args.output_dir)
    print(
        f"Imported {summary['vehicle_dtc_records']} vehicle/DTC records "
        f"for {summary['vehicles']} vehicles into {args.output_dir}"
    )


if __name__ == "__main__":
    main()
