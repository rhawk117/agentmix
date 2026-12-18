#!/usr/bin/env bash
# PostToolUse hook for Edit|Write|MultiEdit: Prettier formats the edited file, then oxlint (.ts) or markdownlint (.md) fixes it.
# Exit 2 with the remaining problems on stderr so Claude fixes them; unsupported files exit 0 quietly.
set -uo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

readonly PRETTIER_CACHE=".cache/prettier/cache.json"

edited_file() {
  jq -er '.tool_input.file_path // empty' 2>/dev/null
}

run_prettier() {
  { bun run prettier --write --cache --cache-location "$PRETTIER_CACHE" --log-level warn -- "$1" >/dev/null; } 2>&1
}

linter_for() {
  case "$1" in
    *.ts) echo oxlint ;;
    *.md) echo markdownlint ;;
  esac
}

run_linter() {
  case "$1" in
    oxlint) bun run oxlint --fix -- "$2" ;;
    markdownlint) bun run markdownlint-cli2 --fix ":$2" ;; # NOTE:: the ":" prefix makes markdownlint-cli2 read a literal path, not a glob
  esac
}

main() {
  local file_path prettier_output prettier_status linter lint_output lint_status status=0

  file_path=$(edited_file) || exit 0
  [[ -f "$file_path" ]] || exit 0
  in_project "$file_path" || exit 0

  case "$file_path" in
    *.ts | *.js | *.mjs | *.json | *.jsonc | *.md | *.yml | *.yaml | *.html | *.css) ;;
    *) exit 0 ;;
  esac

  cd "$PROJECT_DIR" || exit 0
  toolchain_ready || exit 0

  prettier_output=$(run_prettier "$file_path")
  prettier_status=$?
  if ((prettier_status != 0)); then
    printf 'Prettier could not format %s:\n%s\n' "$file_path" "$prettier_output" >&2
    status=2
  fi

  linter=$(linter_for "$file_path")
  [[ -n "$linter" ]] || exit "$status"

  lint_output=$(run_linter "$linter" "$file_path" 2>&1)
  lint_status=$?

  # NOTE:: linter fixes can change layout, so Prettier formats again last
  ((prettier_status != 0)) || run_prettier "$file_path" >/dev/null

  case "$lint_status" in
    0) ;;
    1)
      printf '%s found problems it cannot fix in %s:\n%s\n' "$linter" "$file_path" "$lint_output" >&2
      status=2
      ;;
    *)
      printf '%s failed to run on %s:\n%s\n' "$linter" "$file_path" "$lint_output" >&2
      ((status != 0)) || status=1
      ;;
  esac
  exit "$status"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi
