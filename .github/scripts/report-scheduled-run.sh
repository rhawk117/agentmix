#!/usr/bin/env bash
# Opens, updates or closes the one tracking issue for a scheduled workflow, titled ISSUE_TITLE.
# A failed run writes its findings (SARIF, a Vitest JSON report or a Stryker JSON report) into the issue body.
set -euo pipefail

readonly LOGGING_UTILS="./scripts/log.sh"
readonly BOT_LOGIN="github-actions[bot]"
readonly ISSUE_TITLE="${ISSUE_TITLE:?}"
readonly RUN_RESULT="${RUN_RESULT:?}"
readonly FINDINGS_FORMAT="${FINDINGS_FORMAT:-none}"
readonly FINDINGS_ARTIFACT="${FINDINGS_ARTIFACT:-}"
readonly FINDINGS_NAME="${FINDINGS_NAME:-findings.json}"
readonly WORKFLOW_URL="${GITHUB_SERVER_URL:?}/${GITHUB_REPOSITORY:?}/actions/runs/${GITHUB_RUN_ID:?}"
readonly REPORT_FILE="${RUNNER_TEMP:?}/scheduled-run-report.md"
readonly FINDINGS_FILE="${RUNNER_TEMP}/${FINDINGS_NAME}"
readonly LISTED_FINDINGS=25
readonly MESSAGE_CHARACTERS=300

existing_issue=""

main() {
  setup_environment
  find_existing_issue

  if [[ "$RUN_RESULT" == success ]]; then
    resolve_issue
    return
  fi

  download_findings
  write_failure_report
  publish_issue
}

setup_environment() {
  local repository_root
  repository_root=$(git rev-parse --show-toplevel)
  cd "$repository_root"

  # shellcheck source=scripts/log.sh
  source "$LOGGING_UTILS"
}

find_existing_issue() {
  log::step "Find Existing Tracking Issue"

  existing_issue=$(gh issue list \
    --state open \
    --search "\"$ISSUE_TITLE\" in:title" \
    --limit 100 \
    --json number,title,author \
    --jq "[.[] | select(.title == \"$ISSUE_TITLE\" and .author.login == \"$BOT_LOGIN\") | .number][0] // empty")

  log::step_end
}

download_findings() {
  log::step "Download Findings"

  if [[ -z "$FINDINGS_ARTIFACT" ]]; then
    log::info "This workflow reports no findings artifact."
  elif ! gh run download "$GITHUB_RUN_ID" --name "$FINDINGS_ARTIFACT" --dir "$RUNNER_TEMP"; then
    log::warn "No findings artifact found; linking workflow logs instead."
  fi

  log::step_end
}

format_sarif() {
  jq -r --argjson listed "$LISTED_FINDINGS" --argjson characters "$MESSAGE_CHARACTERS" '
    [.runs[]?.results[]?] as $findings |
    "**SARIF findings:** \($findings | length)\n",
    ($findings[:$listed][] |
      "- **\(.ruleId // "unknown")** (\(.level // "unspecified")): " +
      ((.message.text // "No description") | gsub("[\r\n]"; " ") | .[:$characters])),
    (if ($findings | length) > $listed then "\nShowing \($listed) findings. See the complete artifact." else empty end)
  ' "$FINDINGS_FILE"
}

format_vitest() {
  jq -r --argjson listed "$LISTED_FINDINGS" --argjson characters "$MESSAGE_CHARACTERS" '
    [.testResults[]?.assertionResults[]? | select(.status == "failed")] as $failed |
    "**Failed tests:** \($failed | length) of \(.numTotalTests // 0)\n",
    ($failed[:$listed][] |
      "- **\(.fullName)**: " +
      ((.failureMessages[0] // "No message") | gsub("[\r\n]+"; " ") | .[:$characters])),
    (if ($failed | length) > $listed then "\nShowing \($listed) failures. See the complete artifact." else empty end)
  ' "$FINDINGS_FILE"
}

format_stryker() {
  jq -r --argjson listed "$LISTED_FINDINGS" '
    [.files | to_entries[] | .key as $file | .value.mutants[] | . + {file: $file}] as $mutants |
    ([$mutants[] | select(.status == "Killed" or .status == "Timeout")] | length) as $detected |
    [$mutants[] | select(.status == "Survived" or .status == "NoCoverage")] as $undetected |
    (($detected + ($undetected | length))) as $scored |
    "**Mutation score:** \(if $scored == 0 then "n/a" else ($detected * 10000 / $scored | floor / 100 | tostring) + "%" end) (\($undetected | length) undetected of \($scored))\n",
    ($undetected[:$listed][] |
      "- `\(.file):\(.location.start.line)` \(.mutatorName) (\(.status))"),
    (if ($undetected | length) > $listed then "\nShowing \($listed) mutants. See the complete artifact." else empty end)
  ' "$FINDINGS_FILE"
}

format_findings() {
  if [[ "$FINDINGS_FORMAT" == none ]]; then
    printf '%s\n' 'See the workflow logs for details.'
    return
  fi

  if [[ ! -s "$FINDINGS_FILE" ]] || ! jq -e 'type == "object"' "$FINDINGS_FILE" >/dev/null 2>&1; then
    printf '%s\n' 'No valid findings report was generated. Check the workflow logs.'
    return
  fi

  case "$FINDINGS_FORMAT" in
    sarif) format_sarif ;;
    vitest) format_vitest ;;
    stryker) format_stryker ;;
    *) printf 'Unknown findings format "%s". Check the workflow logs.\n' "$FINDINGS_FORMAT" ;;
  esac
}

write_failure_report() {
  log::step "Generate Failure Report"

  {
    printf '## %s\n\n' "$ISSUE_TITLE"
    printf -- '- **Result:** %s\n' "$RUN_RESULT"
    printf -- '- **Commit:** %s\n' "$GITHUB_SHA"
    printf -- '- **Run:** [View logs and artifacts](%s)\n' "$WORKFLOW_URL"
    printf '\n%s\n\n' '### Findings'
    format_findings
  } >"$REPORT_FILE"

  cat "$REPORT_FILE" >>"$GITHUB_STEP_SUMMARY"
  log::step_end
}

publish_issue() {
  log::step "Publish Tracking Issue"

  if [[ -z "$existing_issue" ]]; then
    gh issue create --title "$ISSUE_TITLE" --body-file "$REPORT_FILE"
  else
    gh issue edit "$existing_issue" --body-file "$REPORT_FILE"
  fi

  log::step_end
}

resolve_issue() {
  log::step "Resolve Tracking Issue"

  if [[ -n "$existing_issue" ]]; then
    gh issue close "$existing_issue" \
      --reason completed \
      --comment "Passed again: $WORKFLOW_URL"
  fi

  printf 'Passed: %s\n' "$WORKFLOW_URL" >>"$GITHUB_STEP_SUMMARY"
  log::step_end
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi
