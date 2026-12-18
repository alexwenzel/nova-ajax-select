# Nova Ajax Select

Ajax populated select fields based on the values of other fields and when they change.

[![Latest Version on Packagist](https://img.shields.io/packagist/v/alexwenzel/ajax-select.svg)](https://packagist.org/packages/alexwenzel/ajax-select)
[![Total Downloads](https://img.shields.io/packagist/dt/alexwenzel/ajax-select.svg)](https://packagist.org/packages/alexwenzel/ajax-select)
[![License](https://img.shields.io/packagist/l/alexwenzel/ajax-select.svg)](license.md)
[![CI](https://github.com/alexwenzel/nova-ajax-select/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/alexwenzel/nova-ajax-select/actions/workflows/ci.yml)

![nova-ajax-select](docs/demo.gif)

<sub>Demo from the original package. Previously hosted at
[user-images.githubusercontent.com](https://user-images.githubusercontent.com/29180903/52602810-15c53900-2e32-11e9-9ade-492bfe80b234.gif),
now mirrored in this repository.</sub>

This is a fork of [https://github.com/dillingham/nova-ajax-select](https://github.com/dillingham/nova-ajax-select). For the supported versions see [Compatibility](#compatibility).

## What it does

Nova's `Select` field needs all of its options up front. Dependent choices, such as the cities of the selected state or the users of the selected company, are either too many to load or only known once another field has a value. `AjaxSelect` is a select field that loads its options from a URL of your application and reloads them whenever its parent field changes.

**How it works:** you give the field an endpoint like `/api/company/{company}/users` and the attribute of the parent field. When the parent changes, the field puts the parent's value into the URL, requests it and shows the returned `value`/`display` pairs. Until the parent has a value, the field stays disabled.

## Compatibility

| | Tested in CI | Declared in `composer.json` |
| --- | --- | --- |
| PHP | 8.0, 8.1, 8.2, 8.3, 8.4 | ^8.0 |
| Laravel | 8, 9, 10, 11 | 8 to 12 |
| Laravel Nova | 4 (4.35.3) | ^4.0 \| ^5.0 |

Every push is tested against PHP 8.0 to 8.4 with Laravel 8 to 11 and Nova 4, plus browser tests in a real Nova 4 app. Laravel 12 and Nova 5 are allowed by `composer.json` but are **not covered by the test suite**.

## Install

```
composer require alexwenzel/ajax-select
```

The field registers its JavaScript with Nova automatically through its service provider. There is nothing to publish or build.

## Quickstart

### Usage

Specify a request url & optionally the `parent($attribute)` to watch & trigger the ajax select:

```php
use Alexwenzel\AjaxSelect\AjaxSelect;
```

```php
BelongsTo::make('Company'),

AjaxSelect::make('User')
    ->get('/api/company/{company}/users')
    ->parent('company'),
```

Add the field for index & detail views display. AjaxSelect is for forms only

```php
BelongsTo::make('User')->exceptOnForms(),
```

### Request Url:

In the above example, we say `company` is the parent.

The `{company}` url parameter will equal the selected `Company` field value.

Besides `{<parent attribute>}`, the URL may contain two more placeholders:

| Placeholder | Replaced with |
| --- | --- |
| `{<parent attribute>}` | the current value of the parent field (for a `BelongsTo` parent: the id of the selected resource) |
| `{resource-name}` | the URI key of the current resource, e.g. `orders` |
| `{resource-id}` | the id of the edited resource, empty on create |

Every occurrence of a placeholder is replaced. The parent value is URL-encoded (`encodeURIComponent`), so characters such as spaces, `?`, `&` or `#` stay inside the placeholder instead of changing the URL; usual ids and slugs are unchanged. An empty value leaves the placeholder empty.

Without `parent()`, the options are loaded once when the form opens.

### Response Format:

The select field expects a `value` & `display`. Map your results like so:

```php
Route::get('api/company/{company}/users', function($company_id) {

    $company = \App\Company::find($company_id);

    return $company->users->map(function($user) {
        return [ 'value' => $user->id, 'display' => $user->name ];
    });
})->middleware(['nova']);
```

### Behaviour

- The field is disabled while its parent has no value and while no options are available.
- A parent "has no value" when it is `null`, empty (`''`) or an empty array. `0` and `false` are values: they load the options, and an option with value `0` can be selected and saved.
- An empty selection is sent as `''`; Laravel's `ConvertEmptyStringsToNull` middleware (on by default) stores it as `null`.
- With an empty response the field shows "No Results". The same applies if the request fails or the response is not a JSON array; the value is then cleared, and Nova shows its error message for server errors.
- If the current value is not among the newly loaded options, the field is cleared.
- When editing, the stored value is selected again once the options are loaded.

## Recipes

### Make children depend on other children

`City` makes a request based on `State`, which makes a request based on `Country`:

```php
Select::make('Country')
    ->options([]),

AjaxSelect::make('State')
    ->get('/api/country/{country}/states')
    ->parent('country'),

AjaxSelect::make('City')
    ->get('/api/state/{state}/cities')
    ->parent('state'),
```

### Make multiple children depend on one parent

`File` & `Comment` will both make a request based on `Project`

```php
BelongsTo::make('Project'),

AjaxSelect::make('File')
    ->get('/{project}/files')
    ->parent('project'),

AjaxSelect::make('Comment')
    ->get('/{project}/comments')
    ->parent('project'),
```

### A select field as parent with static options

```php
Select::make('Country', 'country')->options([
    'de' => 'Germany',
    'us' => 'United States',
]),

AjaxSelect::make('State', 'state')
    ->get('/api/country/{country}/states')
    ->parent('country'),
```

```php
Route::get('api/country/{country}/states', function (string $country) {
    $states = [
        'de' => ['be' => 'Berlin', 'by' => 'Bavaria'],
        'us' => ['ca' => 'California', 'ny' => 'New York'],
    ];

    return collect($states[$country] ?? [])
        ->map(fn ($display, $value) => ['value' => $value, 'display' => $display])
        ->values();
})->middleware(['nova']);
```

### Use the edited resource in the request

```php
AjaxSelect::make('Contact')
    ->get('/api/{resource-name}/{resource-id}/contacts'),
```

On the edit page this requests e.g. `/api/orders/42/contacts`; on the create page `{resource-id}` is empty.

### Protect the endpoint

The endpoints are regular Laravel routes. Put them behind Nova's middleware (as in the examples above) or your own `auth` middleware, and check in the route that the user may see the returned records.

## Known limitations

- In a chain of three fields (e.g. country → state → city), changing the first field clears the second, but the third can keep its previous value until it is changed. Check such values server-side.
- The field is meant for forms. Use a regular field such as `BelongsTo` or `Text` for index and detail pages (see above).

## Contributing

Pull requests are welcome and go against the `develop` branch; `master` holds the released code. The JavaScript logic is tested with Vitest (`npm test`). The PHP tests use PHPUnit with Orchestra Testbench and need Laravel Nova, which requires a license; see [AGENTS.md](https://github.com/alexwenzel/nova-ajax-select/blob/develop/AGENTS.md) for the exact commands.

Changes are listed in [CHANGELOG.md](CHANGELOG.md); release notes are published on the [releases page](https://github.com/alexwenzel/nova-ajax-select/releases).

## License

The MIT License (MIT). See [license.md](license.md).
