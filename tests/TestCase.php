<?php

namespace Alexwenzel\AjaxSelect\Tests;

use Alexwenzel\AjaxSelect\FieldServiceProvider;
use Orchestra\Testbench\TestCase as Orchestra;

abstract class TestCase extends Orchestra
{
    /**
     * @param  \Illuminate\Foundation\Application  $app
     * @return array<int, class-string>
     */
    protected function getPackageProviders($app)
    {
        return [FieldServiceProvider::class];
    }
}
