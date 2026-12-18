<?php

namespace Alexwenzel\AjaxSelect\Tests;

use Alexwenzel\AjaxSelect\FieldServiceProvider;
use Illuminate\Http\Request;
use Laravel\Nova\Events\ServingNova;
use Laravel\Nova\Nova;

class FieldServiceProviderTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Nova::$scripts = [];
    }

    protected function tearDown(): void
    {
        Nova::$scripts = [];

        parent::tearDown();
    }

    public function test_it_is_registered_in_the_application()
    {
        $this->assertNotNull($this->app->getProvider(FieldServiceProvider::class));
    }

    public function test_it_registers_the_compiled_script_when_nova_is_serving()
    {
        $named = function () {
            return array_values(array_filter(Nova::allScripts(), function ($script) {
                return $script->name() === 'ajax-select';
            }));
        };

        $this->assertCount(0, $named(), 'Nothing is registered before Nova serves.');

        ServingNova::dispatch(Request::create('/'));

        $scripts = $named();

        $this->assertCount(1, $scripts);
        $this->assertFileExists($scripts[0]->path());
        $this->assertSame(realpath(__DIR__.'/../dist/js/field.js'), realpath($scripts[0]->path()));
    }

    public function test_package_discovery_lists_the_provider()
    {
        $composer = json_decode(file_get_contents(__DIR__.'/../composer.json'), true);

        $this->assertContains(FieldServiceProvider::class, $composer['extra']['laravel']['providers']);
    }
}
