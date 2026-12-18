<?php

namespace Alexwenzel\AjaxSelect\Tests;

use Alexwenzel\AjaxSelect\AjaxSelect;
use Laravel\Nova\Http\Requests\NovaRequest;

class AjaxSelectTest extends TestCase
{
    public function test_it_uses_the_ajax_select_component()
    {
        $field = AjaxSelect::make('User');

        $this->assertSame('ajax-select', $field->component());
        $this->assertSame('User', $field->name);
        $this->assertSame('user', $field->attribute);
    }

    public function test_get_sets_the_endpoint_meta_and_is_fluent()
    {
        $field = AjaxSelect::make('User');

        $this->assertSame($field, $field->get('/api/company/{company}/users'));
        $this->assertSame('/api/company/{company}/users', $field->meta()['endpoint']);
    }

    public function test_parent_sets_the_parent_attribute_meta_and_is_fluent()
    {
        $field = AjaxSelect::make('User');

        $this->assertSame($field, $field->parent('company'));
        $this->assertSame('company', $field->meta()['parent_attribute']);
    }

    public function test_get_and_parent_can_be_chained_and_do_not_overwrite_each_other()
    {
        $field = AjaxSelect::make('User')
            ->get('/api/company/{company}/users')
            ->parent('company');

        $this->assertSame('/api/company/{company}/users', $field->meta()['endpoint']);
        $this->assertSame('company', $field->meta()['parent_attribute']);
    }

    public function test_calling_get_or_parent_again_replaces_the_value()
    {
        $field = AjaxSelect::make('User')
            ->get('/first')->parent('first')
            ->get('/second')->parent('second');

        $this->assertSame('/second', $field->meta()['endpoint']);
        $this->assertSame('second', $field->meta()['parent_attribute']);
    }

    public function test_json_serialize_contains_component_and_meta()
    {
        $json = AjaxSelect::make('User')
            ->get('/api/company/{company}/users')
            ->parent('company')
            ->jsonSerialize();

        $this->assertSame('ajax-select', $json['component']);
        $this->assertSame('user', $json['attribute']);
        $this->assertSame('/api/company/{company}/users', $json['endpoint']);
        $this->assertSame('company', $json['parent_attribute']);
    }

    public function test_json_serialize_without_get_and_parent_has_no_endpoint_keys()
    {
        // Current behaviour: nothing is defaulted, the Vue field has to cope with missing meta.
        $json = AjaxSelect::make('User')->jsonSerialize();

        $this->assertSame('ajax-select', $json['component']);
        $this->assertArrayNotHasKey('endpoint', $json);
        $this->assertArrayNotHasKey('parent_attribute', $json);
    }

    public function test_it_is_hidden_on_index_and_detail_but_shown_on_forms()
    {
        $field = AjaxSelect::make('User');
        $request = NovaRequest::create('/');

        $this->assertFalse($field->showOnIndex);
        $this->assertFalse($field->showOnDetail);
        $this->assertFalse($field->isShownOnIndex($request, null));
        $this->assertFalse($field->isShownOnDetail($request, null));
        $this->assertTrue($field->isShownOnCreation($request));
        $this->assertTrue($field->isShownOnUpdate($request, null));
    }
}
