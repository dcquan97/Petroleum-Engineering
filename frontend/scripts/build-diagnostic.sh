#!/bin/sh

build_log=$(mktemp) || exit $?
trap 'rm -f "$build_log"' 0
status=0
npm run build >"$build_log" 2>&1 || status=$?

if [ "$status" -eq 0 ]; then
  cat "$build_log"
  exit "$status"
fi

printf 'npm run build failed (exit %s)\n' "$status"
LC_ALL=C awk '
  function emit(line) {
    if (line == "" || printed[line] || emitted >= 5) return
    print substr(line, 1, 188)
    printed[line] = 1
    emitted++
  }
  {
    line = $0
    gsub(/\033\][^\007\033]*(\007|\033\\)/, "", line)
    gsub(/\033\[[0-?]*[ -\/]*[@-~]/, "", line)
    gsub(/\t/, "    ", line)
    gsub(/[[:cntrl:]]/, "", line)
    if (line ~ /^[[:space:]]*["\047]?watchFiles["\047]?[[:space:]]*:/) {
      watching = line ~ /\[/ && line !~ /\]/
      next
    }
    if (watching) {
      if (line ~ /^[[:space:]]*\]/) watching = 0
      next
    }

    if (tolower(line) ~ /(authorization|credential|password|passwd|secret|token|api[_-]?key|private[_-]?key|cookie)[[:alnum:]_-]*["\047]?[[:space:]]*[:=]/) next
    gsub(/https?:\/\/[^\/[:space:]@]+@/, "[redacted]@", line)
    gsub(/[Bb]earer[[:space:]]+[A-Za-z0-9._~+\/=-]+/, "Bearer [redacted]", line)
    if (line ~ /^[[:space:]]*(at[[:space:]]|$)/) next

    if (match(line, /^[[:space:]]*["\047]?(code|exporter|importer|id)["\047]?[[:space:]]*:/)) {
      key = substr(line, 1, RLENGTH)
      gsub(/[[:space:]"\047:]/, "", key)
      if (!(key in details)) details[key] = line
      next
    }

    if (line ~ /^[[:space:]]*>?[[:space:]]*[0-9]+[[:space:]]*\|/) {
      if (!source_line) source_line = line
      if (!highlight && line ~ /^[[:space:]]*>/) highlight = line
      next
    }
    if (line ~ /^[[:space:]]*\|?[[:space:]]*\^/) {
      if (!caret) caret = line
      next
    }

    rank = 0
    if (line ~ /^[[:space:]]*(Could not resolve[[:space:]]|UNRESOLVED_IMPORT([[:space:]:]|$)|((ERROR|Error)[[:space:]:]+)?(Error[[:space:]]+)?(\[RollupError\]|RollupError):?[[:space:]]+[^[:space:]])/) rank = 3
    else if (line ~ /^[[:space:]]*\[nitro\][[:space:]]+(ERROR|Error|error)[[:space:]:]+[^[:space:]]/) rank = 3
    else if (line ~ /^[[:space:]]*(\[[^]]+\][[:space:]]+)?(ERROR|Error|SyntaxError|TypeError)[[:space:]:]+[^[:space:]]/) rank = 2
    if (rank > best) {
      best = rank
      message = line
    }

    if (line ~ /^[[:space:]]*(npm (error|ERR!) (code|path|command|A complete log)|[>{},]|\])/) next
    previous_context = latest_context
    latest_context = line
    if (tolower(line) ~ /fail|error|unexpected|invalid|cannot|could not/) error_context = line
  }
  END {
    if (message) emit(message)
    else if (error_context) emit(error_context)
    emit(details["code"])
    emit(details["exporter"])
    emit(details["importer"])
    emit(details["id"])
    emit(highlight ? highlight : source_line)
    emit(caret)
    if (!message) {
      emit(previous_context)
      emit(latest_context)
    }
    if (!emitted) print "No recognized build error marker in captured output."
  }' "$build_log"

exit "$status"
