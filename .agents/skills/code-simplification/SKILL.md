---
name: code-simplification
description: Review existing code for unnecessary complexity, premature abstractions, excessive indirection and non-idiomatic implementations. Use after implementing a feature or before closing a milestone.
---

# Code simplification

Reduce implementation complexity while preserving required behaviour, correctness and architectural boundaries.

## Review focus

- Premature abstractions and speculative extensibility.
- Interfaces, wrappers and factories without a meaningful responsibility.
- Excessive indirection and unnecessary layers.
- Duplicated logic and redundant state.
- Custom infrastructure where standard framework functionality suffices.
- Unnecessarily complex control flow and defensive programming.
- Excessive fragmentation into small files, functions or components.
- Test infrastructure disproportionate to the behaviour being tested.
- Temporary functionality that introduces permanent architectural complexity.

## Principles

- Prefer idiomatic language and framework conventions.
- Justify abstractions by current requirements or concrete architectural constraints.
- Preserve meaningful domain boundaries, validation and error handling.
- Prefer readability over minimising line count.
- Do not introduce new abstractions merely to consolidate superficially similar code.
- Do not simplify by removing required behaviour or meaningful test coverage.
- Prefer deletion over replacement. Before proposing a new abstraction, consider whether the existing abstraction can simply be removed.
- A simplification must demonstrate a net reduction in conceptual complexity. Increases in code size, indirection or lifecycle responsibilities require explicit justification.
- Do not treat architectural rearrangement as simplification.

## Process

1. Inspect the implementation, its callers, tests and relevant requirements.
2. Identify concrete simplification opportunities.
3. For each finding, explain the existing complexity, proposed alternative and trade-offs, with file references.
4. Distinguish substantial improvements from subjective style preferences.
5. Present findings before modifying code and wait for approval.
