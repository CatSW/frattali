---
title: SOLUTION_GOVERNANCE - frattali
solution: frattali
updated: 2026-12-20
workflow: TDM 1.6
---
# Esploratore di polinomi f(z) - Solution Governance

## Identity
- Solution: frattali 
- EntryFile: `fractal-explorer.html` (nome invariabile: URL GitHub Pages e link `#v=` già condivisi). 
- DefaultChangeLogPath: `Documentation/Changelog.md`

## Active Plan
- File: `.ai-context/Piano-Multi-Task.md`
- Alias: mandrake

## ContextBundler Output Configuration
- `ContextBundler_output_base64: false`
- Precedenza di risoluzione: Env `TURBOAI_CONTEXTBUNDLER_OUTPUT_BASE64` > questo valore di governance > default `false`.
- Missing setting defaults to `false`.

## Documentation & Changelog Policy
- Changelog: Keep a Changelog, solo il delta nuovo, storico intatto.

