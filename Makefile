SHELL := /usr/bin/env bash
BUN ?= bun
REFERENCE_PORT ?= 4173
.DEFAULT_GOAL := help

.PHONY: help sync hooks format lint typecheck test test-smoke test-deep mutate build package validate demo reference check

help: ## Show available targets
	@awk 'BEGIN {FS = ":.*## "; printf "Usage: make <target>\n\nTargets:\n"} /^[a-zA-Z0-9_.-]+:.*## / {printf "  %-12s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

sync: ## Install dependencies exactly as locked in bun.lock
	$(BUN) install --frozen-lockfile

hooks: ## Install the prek git hooks
	$(BUN) run hooks

format: ## Run the prek format hooks on all files
	$(BUN) run format

lint: ## Run the prek lint hooks on all files
	$(BUN) run lint

typecheck: ## Type-check the root config and every workspace
	$(BUN) run typecheck

test: ## Run every test at the standard tier
	$(BUN) run test

test-smoke: ## Run the smoke tier, skipping tests tagged slow
	$(BUN) run test:smoke

test-deep: ## Run every property at the deep tier
	$(BUN) run test:deep

mutate: ## Run Stryker over every package's src and write reports/mutation
	$(BUN) run mutate

build: ## Build the libraries (JS and .d.ts) and the demo
	$(BUN) run build

package: ## Build the core and check what npm would publish (publint, attw)
	$(BUN) run --filter autogroove build
	$(BUN) run --filter autogroove check:package

validate: ## Validate the Claude Code plugin strictly
	$(BUN) run --filter autogroove-plugin validate

demo: ## Start the demo dev server
	$(BUN) run demo:dev

reference: ## Serve the Session groove prototype from .ref/session-groove
	python3 -m http.server $(REFERENCE_PORT) --bind 127.0.0.1 --directory .ref/session-groove

check: ## Lint, type-check, test and build, as CI does
	$(BUN) run check
