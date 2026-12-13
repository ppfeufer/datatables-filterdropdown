.PHONY: coverage
coverage:
	@echo "Running tests with coverage …"
	@npm run coverage

.PHONY: lint-js
lint-js:
	@echo "Linting JavaScript files …"
	@npm run lint

.PHONY: minify-js
minify-js:
	@echo "Minifying JavaScript files …"
	@npm run minify

.PHONY: build
build:
	@echo "Building distributable files …"
	@npm run build

.PHONY: readme-changelog
readme-changelog:
	@/usr/bin/env python3 .make/update_readme_changelog.py

help::
	@echo "  $(TEXT_UNDERLINE)Development:$(TEXT_UNDERLINE_END)"
	@echo "    build                     Build distributable files (bundle + minify)"
	@echo "    lint-js                   Lint JavaScript files"
	@echo "    minify-js                 Minify JavaScript files"
	@echo "    readme-changelog          Update README.md with the latest released changelog section"
	@echo ""
