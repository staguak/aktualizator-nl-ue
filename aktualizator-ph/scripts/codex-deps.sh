#!/usr/bin/env bash
# Provisioning Node/Python is the environment's responsibility; refresh deps only.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
cache=${CODEX_DEPS_CACHE:-/workspace/.cache}
node_version=$(cat .node-version)
if [[ $(node --version) != "v$node_version" ]]; then
  echo "Expected Node $node_version; provision it before dependency setup." >&2
  exit 1
fi
python_version=$(python3.12 -c 'import platform; print(platform.python_version())')
if [[ $python_version != 3.12.* ]]; then
  echo 'Expected Python 3.12.' >&2
  exit 1
fi
if [[ -L node_modules || -L .venv ]]; then
  echo 'Refusing dependency directories that are symbolic links.' >&2
  exit 1
fi
mkdir -p -- "$cache/npm" "$cache/pip"
requirements=(scripts/xml-requirements.txt scripts/rdf-requirements.txt scripts/image-requirements.txt scripts/workflow-requirements.txt)
platform=$(uname -sm)
node_key=$( { printf '%s\n' "$platform" "$node_version" "$(npm --version)"; sha256sum .node-version package.json package-lock.json; } | sha256sum | cut -d' ' -f1)
python_key=$( { printf '%s\n' "$platform" "$python_version"; sha256sum "${requirements[@]}"; } | sha256sum | cut -d' ' -f1)
node_stamp=node_modules/.codex-deps.sha256
python_stamp=.venv/.codex-deps.sha256
if [[ -f $node_stamp && $(cat "$node_stamp") == "$node_key" && -x node_modules/.bin/tsc && -x node_modules/.bin/tsx ]] && npm ls --depth=0 --offline --silent >/dev/null 2>&1; then
  echo 'Node dependencies: cached'
else
  rm -f -- "$node_stamp"
  npm ci --ignore-scripts --no-audit --no-fund --prefer-offline --strict-ssl=true --cache "$cache/npm"
  printf '%s\n' "$node_key" > "$node_stamp"
fi
if [[ -f $python_stamp && $(cat "$python_stamp") == "$python_key" && -x .venv/bin/python ]] &&
  .venv/bin/python -c 'import sys; sys.exit(not (sys.version_info[:2] == (3, 12) and sys.prefix != sys.base_prefix))' &&
  .venv/bin/python -m pip check >/dev/null &&
  .venv/bin/python -c 'import importlib.metadata as m, re, sys; from pathlib import Path; pins = [p for f in sys.argv[1:] for p in re.findall(r"^([\w.-]+)==([^\s\\]+)", Path(f).read_text(), re.M)]; sys.exit(not (pins and all(m.version(n) == v for n, v in pins)))' "${requirements[@]}"; then
  echo 'Python dependencies: cached'
else
  rm -f -- "$python_stamp"
  python3.12 -m venv --clear .venv
  args=()
  for file in "${requirements[@]}"; do args+=(-r "$file"); done
  .venv/bin/python -m pip install --require-hashes --only-binary=:all: --disable-pip-version-check --index-url https://pypi.org/simple --cache-dir "$cache/pip" "${args[@]}"
  .venv/bin/python -m pip check
  printf '%s\n' "$python_key" > "$python_stamp"
fi
