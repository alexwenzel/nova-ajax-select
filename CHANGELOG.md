# Changelog

All notable changes to this package are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Versions before 1.2.0 were tagged with two digits (`1.0`, `1.1`).

## [Unreleased]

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

### Fixed

- A field inside a DependencyContainer finds its parent field outside the container. Before, it never loaded options. A parent field inside the same container still takes precedence.
- When a parent field changes to an empty value, its dependent fields are cleared as well. Before, the grandchild (e.g. the city after changing the country) kept its old value and was saved without a valid parent. The value of a saved record is still kept when the form opens.

## [1.1] - 2025-03-25

### Changed

- `composer.json` declares the supported versions: Laravel 8 to 12 (`laravel/framework`) and Nova 4 and 5 (`laravel/nova`).
- Readme updated.

## [1.0] - 2022-05-08

### Added

- Initial release: working copy of [dillingham/nova-ajax-select](https://github.com/dillingham/nova-ajax-select) for Nova 4.

[Unreleased]: https://github.com/alexwenzel/nova-ajax-select/compare/1.1...HEAD
[1.1]: https://github.com/alexwenzel/nova-ajax-select/compare/1.0...1.1
[1.0]: https://github.com/alexwenzel/nova-ajax-select/releases/tag/1.0
