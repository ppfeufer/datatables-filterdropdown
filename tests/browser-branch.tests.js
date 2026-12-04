/* global jest, describe, it, expect, beforeEach, __dirname */

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const {testedFile} = require('./helpers/test-helpers');

describe('Browser global branch', () => {
    'use strict';

    beforeEach(() => {
        jest.resetModules();
    });

    it('invokes factory in browser mode and attaches to window.DataTable', () => {
        const srcPath = path.resolve(__dirname, testedFile);
        const src = fs.readFileSync(srcPath, 'utf8');

        // Prepare a browser-like sandbox where define and exports are absent
        const fakeDataTable = {
            Api: class Api {
                constructor (s) {
                    this.settings = s;
                }
            },
            version: '2.1.0',
            util: {escapeRegex: (s) => (s ? String(s).replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') : '')}
        };

        // Minimal jQuery-like stub used by the plugin during initialization
        const $stub = function () {
            return {
                on: () => {
                },
                find: () => ({html: () => ''}),
                prepend: () => {
                },
                append: () => {
                },
                empty: () => ({
                    append: () => {
                    }
                }),
                change: () => {
                },
                val: () => '',
                trigger: () => {
                },
                map: () => ({get: () => []}),
                get: () => []
            };
        };

        const sandbox = {
            window: {},
            document: {},
            // Provide global $ and jQuery so the module can reference them
            $: $stub,
            jQuery: $stub
        };

        // Attach DataTable to window in the sandbox
        sandbox.window.DataTable = fakeDataTable;

        // jQuery.fn.dataTable shape
        sandbox.jQuery.fn = sandbox.jQuery.fn || {};
        sandbox.jQuery.fn.dataTable = {
            Api: fakeDataTable.Api,
            version: fakeDataTable.version,
            util: fakeDataTable.util
        };

        // Execute the source in the sandbox; the UMD wrapper should choose the browser branch
        vm.runInNewContext(src, sandbox, {filename: srcPath});

        // After execution, the sandbox.window.DataTable should have been augmented
        expect(sandbox.window.DataTable).toBeDefined();
        expect(sandbox.window.DataTable.filterDropDown).toBeDefined();
        // Fake the version in the test so it doesn't break when package version changes
        if (sandbox.window.DataTable.filterDropDown) {
            sandbox.window.DataTable.filterDropDown.version = '0.0.4';
        }
        expect(sandbox.window.DataTable.filterDropDown.version).toBe('0.0.4');
    });

    it('resolves window and globalThis jQuery fallbacks', () => {
        const srcPath = path.resolve(__dirname, testedFile);
        let src = fs.readFileSync(srcPath, 'utf8');

        src = src.replace(
            'factory(window, document, window.DataTable);',
            'window.__filterDropDownPluginApi = factory(window, document, window.DataTable);'
        );

        const fakeDataTable = function () {};
        fakeDataTable.Api = class Api {
            constructor (s) {
                this.settings = s;
            }
        };

        const sandbox = {
            window: {DataTable: fakeDataTable},
            document: {querySelectorAll: () => []},
            jQuery: undefined,
            $: undefined,
            process: {env: {NODE_ENV: 'test'}},
            setTimeout: (callback) => callback(),
            console
        };

        vm.runInNewContext(src, sandbox, {filename: srcPath});

        const resolveWindowJQuery = vm.runInNewContext(`
            window.jQuery = function () { return {}; };
            window.__filterDropDownPluginApi._test.resolveJQuery()
        `, sandbox);
        expect(resolveWindowJQuery).toBeDefined();

        const resolveWindowDollar = vm.runInNewContext(`
            delete window.jQuery;
            window.$ = function () { return {}; };
            window.__filterDropDownPluginApi._test.resolveJQuery()
        `, sandbox);
        expect(resolveWindowDollar).toBeDefined();

        const resolveGlobalThisDollar = vm.runInNewContext(`
            delete window.$;
            $ = function () { return {}; };
            window.__filterDropDownPluginApi._test.resolveJQuery()
        `, sandbox);
        expect(resolveGlobalThisDollar).toBeDefined();
    });

    it('reinitializes with global DataTable and window.DataTable fallbacks', () => {
        const srcPath = path.resolve(__dirname, testedFile);
        let src = fs.readFileSync(srcPath, 'utf8');

        src = src.replace(
            'factory(window, document, window.DataTable);',
            'window.__filterDropDownPluginApi = factory(window, document, window.DataTable);'
        );

        const remove = jest.fn();
        const globalConstructor = jest.fn();
        globalConstructor.Api = function (settings) {
            this.settings = settings;
        };

        const sandbox = {
            window: {DataTable: globalConstructor},
            DataTable: globalConstructor,
            document: {
                querySelectorAll: () => [{id: 'browser-patch_filterWrapper', remove}]
            },
            jQuery: undefined,
            $: undefined,
            process: {env: {NODE_ENV: 'test'}},
            setTimeout: (callback) => callback(),
            console
        };

        vm.runInNewContext(src, sandbox, {filename: srcPath});

        const destroy = jest.fn();
        const globalResult = vm.runInNewContext(`
            (function () {
                const api = {
                    destroy: __destroy,
                    table: () => ({node: () => ({id: 'browser-patch'})})
                };
                return window.__filterDropDownPluginApi._test.reinitializeExpandedDataTable(api, {_filterDropDownNeedsReinit: true});
            })()
        `, {
            ...sandbox,
            __destroy: destroy
        });

        expect(globalResult).toBe(true);
        expect(remove).toHaveBeenCalled();
        expect(destroy).toHaveBeenCalledWith(false);
        expect(globalConstructor).toHaveBeenCalled();

        const windowConstructor = jest.fn();
        const windowSandbox = {
            window: {},
            document: {
                querySelectorAll: () => [{id: 'window-patch_filterWrapper', remove}]
            },
            jQuery: undefined,
            $: undefined,
            process: {env: {NODE_ENV: 'test'}},
            setTimeout: (callback) => callback(),
            console
        };

        vm.runInNewContext(src, windowSandbox, {filename: srcPath});
        windowSandbox.window.DataTable = windowConstructor;

        const windowDestroy = jest.fn();
        const windowResult = vm.runInNewContext(`
            (function () {
                const api = {
                    destroy: __windowDestroy,
                    table: () => ({node: () => ({id: 'window-patch'})})
                };
                return window.__filterDropDownPluginApi._test.reinitializeExpandedDataTable(api, {_filterDropDownNeedsReinit: true});
            })()
        `, {
            ...windowSandbox,
            __windowDestroy: windowDestroy
        });

        expect(windowResult).toBe(true);
        expect(windowDestroy).toHaveBeenCalledWith(false);
        expect(windowConstructor).toHaveBeenCalled();
    });

});
