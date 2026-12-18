# HealthLint report exports

Phase 4.16 adds pure string serializers for existing engine reports. They do not execute
rules, recalculate scores, change ordering, or mutate the report. Inputs are typed reports
produced by the engine; arbitrary external report validation is outside scope.

- JSON: complete report, native JSON serialization, two-space indentation by default,
  compact with `pretty: false`, no trailing newline. Existing evidence is retained.
- CSV: fixed diagnostic header, one row per issue in original order, CRLF including
  final separator, header-only for no issues. Missing optional fields are empty. Comma,
  semicolon and tab delimiters are supported. Cells containing delimiter, quotes or
  line breaks are quoted, with doubled internal quotes. Formula-like strings receive
  an apostrophe prefix by default; raw mode is intended for trusted machine imports.
- Text and Markdown: summary, category metrics in catalog order, diagnostics in report
  order and rule execution status in report order. Null scores display as N/A. Root
  pointers display as root. Physical CSV locations are included when present. Newlines,
  carriage returns and tabs in diagnostic text are represented visibly. Markdown escapes
  markup characters using numeric entities. Neither format is a full report interchange format.

CSV, text and Markdown omit expected/actual evidence. All exports may still contain
sensitive data in other fields; no anonymization is promised. No timestamps, filesystem,
network, PDF generation or new runtime dependencies are introduced.
