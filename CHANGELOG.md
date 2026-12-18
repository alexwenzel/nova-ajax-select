# Changelog

All notable changes to this package are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Versions before 1.2.0 were tagged with two digits (`1.0`, `1.1`).

## [Unreleased]

## [1.2.0] - 2026-12-19

### Added

- PHPUnit test suite (Orchestra Testbench) and CI: `composer validate` and `php -l` on PHP 8.0 to 8.4, PHPUnit matrix for Laravel 8 to 11 with Nova 4.
- This changelog and a release workflow; every pull request records its change here.

### Changed

- The field logic moved from `FormField.vue` into `resources/js/ajax-select.js` (no behaviour change), covered by Vitest tests in CI.
- Rewritten readme with installation, usage and a demo.
- Composer archives no longer contain development files (tests, CI, docs, agent rules).
- The frontend build is reproducible: `webpack` is pinned and `package-lock.json` is committed.
- `dist/` rebuilt once with a fixed toolchain, so later rebuilds are byte-identical. The compiled code changed, the behaviour did not.
- Allows Laravel 13 (`laravel/framework` `^13.0`, contributed in #3). Laravel 12 and 13 need Nova 5, which the CI does not cover yet; reported working with Laravel 13 / Nova 5 / PHP 8.5.
- Parent values `0` and `false` now load the options: the endpoint is requested for them, where before the field stayed empty. Endpoints that were never called with `0` or `false` may now receive them.
- The parent value is URL-encoded before it is put into the endpoint (`encodeURIComponent`). Usual ids and slugs are unchanged; values with characters such as spaces, `?`, `&`, `#` or `/` now arrive encoded (`/` as `%2F`) instead of changing the URL. Endpoints that expected such raw characters must decode them.

### Fixed

- A field inside a DependencyContainer finds its parent field outside the container. Before, it never loaded options. A parent field inside the same container still takes precedence.
- When a parent field changes to an empty value, its dependent fields are cleared as well. Before, the grandchild (e.g. the city after changing the country) kept its old value and was saved without a valid parent. The value of a saved record is still kept when the form opens.
- `0` and `false` are real values: a parent value `0` loads the options, an option with value `0` can be selected and is saved as `0`, and a stored `0` is selected again when editing. Before, `0` was treated like an empty value. An empty value no longer matches an option with value `0`.
- Endpoint placeholders are replaced everywhere they occur, not only the first time. `{resource-id}` is filled for the id `0`, a missing resource name leaves `{resource-name}` empty instead of writing `undefined`, and a field without parent no longer replaces a literal `{undefined}`.
- A failing endpoint (e.g. HTTP 500) or a response that is not a JSON array leaves the field in a clear state: it shows "No Results", is disabled and its previous value is cleared, so no stale value is saved. Nova still shows its error message. Before, the old value was saved anyway, and a response that was not an array threw a JavaScript error.

## [1.1] - 2025-03-25

### Changed

- `composer.json` declares the supported versions: Laravel 8 to 12 (`laravel/framework`) and Nova 4 and 5 (`laravel/nova`).
- Readme updated.

## [1.0] - 2022-05-08

### Added

- Initial release: working copy of [dillingham/nova-ajax-select](https://github.com/dillingham/nova-ajax-select) for Nova 4.

[Unreleased]: https://github.com/alexwenzel/nova-ajax-select/compare/1.2.0...HEAD
[1.2.0]: https://github.com/alexwenzel/nova-ajax-select/compare/1.1...1.2.0
[1.1]: https://github.com/alexwenzel/nova-ajax-select/compare/1.0...1.1
[1.0]: https://github.com/alexwenzel/nova-ajax-select/releases/tag/1.0
