<?php

namespace Alexwenzel\AjaxSelect\Tests;

use Alexwenzel\AjaxSelect\AjaxSelect;
use Illuminate\Database\Eloquent\Model;
use Laravel\Nova\Http\Requests\NovaRequest;

/**
 * Pins how the field saves and pre-fills its value today (alexwenzel/nova-components#61).
 * The Vue field sends '' for an empty selection (fillValue() in resources/js/ajax-select.js).
 */
class AjaxSelectValueTest extends TestCase
{
    /**
     * @return \Illuminate\Database\Eloquent\Model
     */
    private function model(array $attributes = [])
    {
        $model = new class extends Model
        {
            protected $guarded = [];
        };

        return $model->forceFill($attributes);
    }

    /**
     * @return \Laravel\Nova\Http\Requests\NovaRequest
     */
    private function request(array $input)
    {
        return NovaRequest::create('/', 'POST', $input);
    }

    public function test_fill_stores_the_request_value()
    {
        $cases = [
            'a numeric string' => ['5', '5'],
            'a string' => ['acme', 'acme'],
            'the string 0' => ['0', '0'],
            // Current behaviour: without ->nullable() an empty selection is stored as '' and not as null.
            // (In an app, Laravel's ConvertEmptyStringsToNull middleware may have turned it into null before.)
            'an empty string (current behaviour)' => ['', ''],
            'null' => [null, null],
        ];

        foreach ($cases as $name => [$input, $expected]) {
            $model = $this->model();

            AjaxSelect::make('User')->fill($this->request(['user' => $input]), $model);

            $this->assertArrayHasKey('user', $model->getAttributes(), $name);
            $this->assertSame($expected, $model->getAttributes()['user'], $name);
        }
    }

    public function test_fill_stores_null_for_an_empty_string_when_nullable()
    {
        $model = $this->model();

        AjaxSelect::make('User')->nullable()->fill($this->request(['user' => '']), $model);

        $this->assertArrayHasKey('user', $model->getAttributes());
        $this->assertNull($model->getAttributes()['user']);
    }

    public function test_fill_leaves_the_model_untouched_when_the_attribute_is_missing()
    {
        $model = $this->model(['user' => 7]);

        AjaxSelect::make('User')->fill($this->request(['other' => '5']), $model);

        $this->assertSame(7, $model->getAttributes()['user']);
    }

    public function test_fill_uses_the_custom_attribute()
    {
        $model = $this->model();

        AjaxSelect::make('User', 'user_id')->fill($this->request(['user_id' => '5']), $model);

        $this->assertSame(['user_id' => '5'], $model->getAttributes());
    }

    public function test_resolve_prefills_the_stored_value()
    {
        $cases = [
            'an integer' => 5,
            'a string' => 'acme',
            // The Vue field turns 0 into '' (initialValue()), the server still sends 0.
            'zero' => 0,
            'null' => null,
        ];

        foreach ($cases as $name => $stored) {
            $field = AjaxSelect::make('User');

            $field->resolve($this->model(['user' => $stored]));

            $this->assertSame($stored, $field->value, $name);
            $this->assertSame($stored, $field->jsonSerialize()['value'], $name);
        }
    }

    public function test_resolve_reads_the_custom_attribute()
    {
        $field = AjaxSelect::make('User', 'user_id');

        $field->resolve($this->model(['user' => 1, 'user_id' => 9]));

        $this->assertSame(9, $field->jsonSerialize()['value']);
    }

    public function test_resolve_without_the_attribute_gives_null()
    {
        $field = AjaxSelect::make('User');

        $field->resolve($this->model());

        $this->assertNull($field->jsonSerialize()['value']);
    }
}
