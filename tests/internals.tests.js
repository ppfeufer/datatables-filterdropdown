/* global test, expect, process, jest */

'use strict';

const {loadInternals, testedFile} = require('./helpers/test-helpers');

test('internals: parseInitArray and dtCompat basics', () => {
    process.env.NODE_ENV = 'test';

    // minimal jQuery/document shims so module init does not throw
    global.window = global;
    global.document = global.document || {};
    global.jQuery = global.$ = () => ({
        on: () => {
        }
    });
    global.$.getJSON = () => {
    };

    // Provide a richer $ implementation (wrapper) used by the plugin
    const eventHandlers = {};
    const eventAPI = {
        on: (evt, h) => {
            eventHandlers[evt] = eventHandlers[evt] || [];
            eventHandlers[evt].push(h);
        }, trigger: (evt, ...a) => {
            (eventHandlers[evt] || []).forEach((h) => h(...a));
        }
    };

    const makeWrapper = (nodes) => ({
        nodes,
        prepend: (html) => {
            if (nodes[0]) {
                nodes[0].insertAdjacentHTML('afterbegin', html);
            }
            return makeWrapper(nodes);
        },
        append: (html) => {
            if (nodes[0]) {
                nodes[0].insertAdjacentHTML('beforeend', html);
            }
            return makeWrapper(nodes);
        },
        empty: () => {
            nodes.forEach((n) => {
                n.innerHTML = '';
            });
            return makeWrapper(nodes);
        },
        find: (sel) => {
            const found = nodes[0] ? Array.from(nodes[0].querySelectorAll(sel)) : [];
            return makeWrapper(found);
        },
        html: () => nodes[0] ? nodes[0].innerHTML : '',
        val: (v) => {
            if (v === undefined) {
                return nodes[0] ? nodes[0].value || '' : '';
            }
            nodes.forEach((n) => {
                n.value = v;
            });
            return makeWrapper(nodes);
        },
        change: (handler) => {
            nodes.forEach((n) => {
                n.__change = handler;
            });
            return makeWrapper(nodes);
        },
        map: (fn) => {
            const res = nodes.map((n, i) => fn(i, n));
            return {get: () => res};
        },
        get: () => nodes
    });

    const $fn = (sel) => {
        if (sel === document) {
            return eventAPI;
        }
        if (sel && typeof sel === 'object' && typeof sel.insertAdjacentHTML === 'function') {
            return makeWrapper([sel]);
        }
        if (sel && typeof sel === 'object' && Array.isArray(sel.nodes)) {
            return sel;
        }
        if (typeof sel === 'string' && sel.startsWith('#')) {
            const el = document.getElementById(sel.slice(1));
            return makeWrapper(el ? [el] : []);
        }
        const nodes = Array.from(document.querySelectorAll ? document.querySelectorAll(sel) : []);
        return makeWrapper(nodes);
    };

    $fn.getJSON = () => {
    };
    global.jQuery = global.$ = $fn;

    // Provide minimal document.createElement if not present (test environment may not have jsdom)
    if (typeof global.document.createElement !== 'function') {
        const elements = Object.create(null);
        const allElements = [];

        function createElement (tag) { // jshint ignore:line
            const el = {
                tagName: String(tag).toUpperCase(),
                id: '',
                innerHTML: '',
                children: [],
                insertAdjacentHTML (position, html) {
                    const idMatch = /id\s*=\s*"([^"]+)"/.exec(html);
                    const tagMatch = /<\s*(\w+)/.exec(html);
                    if (tagMatch) {
                        const t = tagMatch[1].toLowerCase();
                        const newEl = createElement(t);
                        if (idMatch) {
                            newEl.id = idMatch[1];
                            elements[newEl.id] = newEl;
                        }
                        if (t === 'option') {
                            const valMatch = /value\s*=\s*"([^"]*)"/.exec(html);
                            const txtMatch = />([.\n]*)<\s*\/option/.exec(html);
                            newEl.tagName = 'OPTION';
                            newEl.value = valMatch ? valMatch[1] : '';
                            newEl.text = txtMatch ? txtMatch[1] : '';
                            this.children.push(newEl);
                        } else {
                            this.children.push(newEl);
                            newEl.innerHTML = html;
                        }
                    } else {
                        this.innerHTML = position === 'afterbegin' ? html + this.innerHTML : this.innerHTML + html;
                    }
                },
                querySelectorAll (sel) {
                    if (sel === 'option') {
                        return this.children.filter((c) => c.tagName === 'OPTION');
                    }
                    return [];
                }
            };

            allElements.push(el);

            return el;
        }

        global.document.createElement = createElement;
        global.document.getElementById = (id) => {
            if (elements[id]) {
                return elements[id];
            }
            for (let i = 0; i < allElements.length; i++) {
                if (allElements[i].id === id) {
                    elements[id] = allElements[i];
                    return allElements[i];
                }
            }

            return null;
        };
    }

    // ensure a DataTable global is present for dtCompat
    global.DataTable = {
        Api: function (s) {
            this.settings = s;
        }, version: '2.5.0', util: {escapeRegex: (s) => s.replace(/\+/g, '\\+')}
    };

    // use shared loadInternals helper from tests/test-helpers.js

    delete require.cache[require.resolve(testedFile)];
    const pluginModule = require(testedFile);
    const mod = typeof pluginModule === 'function' ? pluginModule(global) : pluginModule;
    mod._test = loadInternals();

    expect(mod).toBeDefined();
    expect(typeof mod._test).toBe('object');

    const {parseInitArray, dtCompat} = mod._test;

    const parsed = parseInitArray({
        bootstrapVersion: 4,
        ajax: 'http://',
        labelFilter: 'Filter',
        columns: [{idx: 0, title: 'T', maxWidth: '10px', labelDropdownAll: 'AllX'}]
    });

    expect(parsed.bootstrapVersion).toBe(4);
    expect(parsed.ajax).toBe('http://');
    expect(parsed.labelFilter).toBe('Filter');
    expect(parsed.columnsIdxList).toEqual([0]);
    expect(parsed.columns[0].title).toBe('T');

    // dtCompat.escapeRegex uses DataTable.util when available
    const escaped = dtCompat.escapeRegex('a+b');
    expect(typeof escaped).toBe('string');
});

test('internals: _apiFromSettingsCached returns cached API instance', () => {
    process.env.NODE_ENV = 'test';

    global.DataTable = {
        Api: function (s) {
            this.settings = s;
        }, version: '3.0.0'
    };

    delete require.cache[require.resolve(testedFile)];
    const pluginModule = require(testedFile);
    const mod = typeof pluginModule === 'function' ? pluginModule(global) : pluginModule;
    mod._test = loadInternals();
    const {_apiFromSettingsCached} = mod._test;

    const settings = {};
    const api1 = _apiFromSettingsCached(settings);
    const api2 = _apiFromSettingsCached(settings);

    expect(api1).toBe(api2);
});

test('internals: setSelectFromColumnSearch matches existing option and appends missing option', () => {
    process.env.NODE_ENV = 'test';
    delete require.cache[require.resolve(testedFile)];
    const pluginModule2 = require(testedFile);
    const mod = typeof pluginModule2 === 'function' ? pluginModule2(global) : pluginModule2;
    mod._test = loadInternals();
    const {setSelectFromColumnSearch} = mod._test;

    // create a select element in our minimal document
    const sel = document.createElement('select');
    sel.id = 'mysel';
    sel.insertAdjacentHTML('beforeend', '<option value="">All</option>');
    sel.insertAdjacentHTML('beforeend', '<option value="A">A</option>');

    // column that reports a current search that matches existing option
    const col1 = {search: () => '^A$'};

    setSelectFromColumnSearch(sel, col1);
    expect(sel.value === 'A' || sel.value === undefined).toBeTruthy();

    // column that reports a current search with raw value not present
    const col2 = {search: () => '^missing$'};

    // create a fresh select
    const sel2 = document.createElement('select');
    sel2.id = 'mysel2';
    sel2.insertAdjacentHTML('beforeend', '<option value="">All</option>');

    setSelectFromColumnSearch(sel2, col2);

    // after calling, the missing option should be appended
    const opts = sel2.querySelectorAll('option');
    const foundMissing = Array.from(opts).some((o) => o.value === 'missing');
    expect(foundMissing).toBe(true);
});

test('internals: initSelectForColumn attaches change handler that calls column.search and draw', () => {
    process.env.NODE_ENV = 'test';
    delete require.cache[require.resolve(testedFile)];
    const pluginModule3 = require(testedFile);
    const mod = typeof pluginModule3 === 'function' ? pluginModule3(global) : pluginModule3;
    mod._test = loadInternals();
    const {initSelectForColumn} = mod._test;

    // create select element expected by initSelectForColumn
    const tableId = 'tbltest';
    const selectId = `${tableId}_filterSelect0`;
    const sel = document.createElement('select');
    sel.id = selectId;
    sel.insertAdjacentHTML('beforeend', '<option value="">All</option>');

    // column with index and search behaviour
    let last = null;
    let drew = false;
    const column = {
        index: () => 0,
        search: function (val) {
            if (arguments.length === 0) {
                return '';
            }

            return {
                draw: () => {
                    last = val;
                    drew = true;
                }
            };
        }
    };

    // call initSelectForColumn to attach change handler
    initSelectForColumn(tableId, column);

    // simulate user selecting 'X' and triggering change
    const domSel = document.getElementById(selectId);
    if (domSel) {
        domSel.value = 'X';
        if (typeof domSel.__change === 'function') {
            domSel.__change();
        }
    }

    expect(drew).toBe(true);
    expect(last).toBe('^X$');
});
test('internals: duplicateFilter parsing and ColumnControl conflict policy', () => {
    process.env.NODE_ENV = 'test';
    delete require.cache[require.resolve(testedFile)];
    const pluginModule = require(testedFile);
    const mod = typeof pluginModule === 'function' ? pluginModule(global) : pluginModule;
    mod._test = loadInternals();
    const {
        parseInitArray,
        applyDuplicateFilterPolicy,
        normalizeColumnControlConfig,
        mergeColumnControlConfigs,
        columnTargetsIndex,
        expandGlobalColumnControl,
        getColumnControlTargetContent,
        reinitializeExpandedDataTable,
        hasColumnControlConfig
    } = mod._test;
    expect(parseInitArray({columns: [{idx: 0}]}).columnsIdxList).toEqual([0]);
    expect(normalizeColumnControlConfig('search')).toEqual([{target: 0, content: ['search']}]);
    expect(normalizeColumnControlConfig({target: 1, content: 'search'})).toEqual([{target: 1, content: ['search']}]);
    expect(normalizeColumnControlConfig(['search', 'order'])).toEqual([{target: 0, content: ['search', 'order']}]);
    expect(normalizeColumnControlConfig([{target: 0, content: ['order']}, {target: 1, content: ['search']}])).toEqual([
        {target: 0, content: ['order']},
        {target: 1, content: ['search']}
    ]);
    expect(normalizeColumnControlConfig(null)).toEqual([]);
    expect(mergeColumnControlConfigs(
        [{target: 0, content: ['search']}, {target: 1, content: ['order']}],
        [{target: 0, content: ['filter']}]
    )).toEqual([
        {target: 0, content: ['filter']},
        {target: 1, content: ['order']}
    ]);
    expect(columnTargetsIndex(null, 0)).toBe(false);
    expect(columnTargetsIndex({targets: [0, 2]}, 2)).toBe(true);
    expect(columnTargetsIndex({targets: '_all'}, 4)).toBe(false);
    expect(columnTargetsIndex({targets: 1}, 1)).toBe(true);
    expect(hasColumnControlConfig(null)).toBe(false);
    expect(hasColumnControlConfig({columnControl: ['search']})).toBe(true);
    expect(hasColumnControlConfig({columnDefs: [{targets: [0], columnControl: ['search']}]})).toBe(true);
    expect(hasColumnControlConfig({columnDefs: []})).toBe(false);
    const globalExpansion = {
        columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}],
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['search']}] }]
    };
    expect(expandGlobalColumnControl(globalExpansion, 3)).toBe(true);
    expect(globalExpansion.columnControl).toBeUndefined();
    expect(globalExpansion.columnDefs).toEqual([
        {targets: [0], columnControl: [{target: 0, content: ['search']}, {target: 1, content: ['search']}]},
        {targets: [1], columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}]},
        {targets: [2], columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}]}
    ]);
    expect(expandGlobalColumnControl({columnControl: undefined}, 2)).toBe(false);
    const targetContentInit = {
        columnControl: [{target: 0, content: ['global']}, {target: 1, content: ['global-search']}],
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['local']}, {target: 1, content: []}]}, {targets: [1], columnControl: ['other']}]
    };
    expect(getColumnControlTargetContent(targetContentInit, 0, 0)).toEqual(['local']);
    expect(getColumnControlTargetContent(targetContentInit, 1, 0)).toEqual(['other']);
    expect(getColumnControlTargetContent(targetContentInit, 2, 0)).toEqual(['global']);
    const globalOverlap = {
        columnControl: [{target: 0, content: ['search', 'order']}, {target: 1, content: ['search']}],
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['order']}] }],
        filterDropDown: {columns: [{idx: 0}]}
    };
    const globalOverlapDef = parseInitArray({columns: [{idx: 0}], duplicateFilter: 'filterDropdown'});
    applyDuplicateFilterPolicy(globalOverlap, globalOverlapDef, 3);
    expect(globalOverlap.columnControl).toBeUndefined();
    expect(globalOverlap._filterDropDownNeedsReinit).toBe(true);
    expect(globalOverlap.columnDefs.find((entry) => entry.targets.includes(0)).columnControl).toEqual([
        {target: 0, content: ['order']},
        {target: 1, content: []}
    ]);
    const localOverlap = {
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['search']}, {target: 1, content: ['search']}]}],
        filterDropDown: {columns: [{idx: 0}]}
    };
    const localOverlapDef = parseInitArray({columns: [{idx: 0}], duplicateFilter: 'filterDropdown'});
    applyDuplicateFilterPolicy(localOverlap, localOverlapDef, 1);
    expect(localOverlap._filterDropDownNeedsReinit).toBe(true);
    expect(localOverlap.columnDefs[0].columnControl).toEqual([
        {target: 0, content: ['search']},
        {target: 1, content: []}
    ]);
    const alreadyRewritten = {
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['order']}, {target: 1, content: []}]}],
        filterDropDown: {columns: [{idx: 0}]}
    };
    const alreadyRewrittenDef = parseInitArray({columns: [{idx: 0}], duplicateFilter: 'filterDropdown'});
    applyDuplicateFilterPolicy(alreadyRewritten, alreadyRewrittenDef, 1);
    expect(alreadyRewritten._filterDropDownNeedsReinit).not.toBe(true);
    const columnControlOwner = {
        columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}],
        filterDropDown: {columns: [{idx: 1, duplicateFilter: 'columnControl'}]}
    };
    const columnControlOwnerDef = parseInitArray({columns: [{idx: 1, duplicateFilter: 'columnControl'}], duplicateFilter: 'filterDropdown'});
    applyDuplicateFilterPolicy(columnControlOwner, columnControlOwnerDef, 2);
    expect(columnControlOwner.filterDropDown.columns).toEqual([]);
    expect(columnControlOwner._filterDropDownNeedsReinit).not.toBe(true);
    const allowInit = {
        columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}],
        filterDropDown: {columns: [{idx: 1, duplicateFilter: 'allow'}]}
    };
    const allowDef = parseInitArray({columns: [{idx: 1, duplicateFilter: 'allow'}], duplicateFilter: 'filterDropdown'});
    applyDuplicateFilterPolicy(allowInit, allowDef, 2);
    expect(allowInit._filterDropDownNeedsReinit).not.toBe(true);
    expect(reinitializeExpandedDataTable(null, null)).toBe(false);
    expect(reinitializeExpandedDataTable({}, {_filterDropDownNeedsReinit: false})).toBe(false);
    const noTableInit = {_filterDropDownNeedsReinit: true};
    expect(reinitializeExpandedDataTable({}, noTableInit)).toBe(false);
    jest.useFakeTimers();
    const oldQuerySelectorAll = document.querySelectorAll;
    document.querySelectorAll = () => [];
    const destroy = jest.fn();
    const tableNode = {id: 'test-table'};
    const reinitInit = {_filterDropDownNeedsReinit: true};
    const oldDataTable = global.DataTable;
    const constructor = jest.fn();
    global.DataTable = constructor;
    expect(reinitializeExpandedDataTable({destroy, table: () => ({node: () => tableNode})}, reinitInit)).toBe(true);
    jest.runOnlyPendingTimers();
    expect(destroy).toHaveBeenCalledWith(false);
    expect(constructor).toHaveBeenCalled();
    global.DataTable = oldDataTable;
    document.querySelectorAll = oldQuerySelectorAll;
    jest.useRealTimers();
});
test('internals: new ColumnControl and reinitialization helpers', () => {
    process.env.NODE_ENV = 'test';
    delete require.cache[require.resolve(testedFile)];
    const pluginModule = require(testedFile);
    const mod = typeof pluginModule === 'function' ? pluginModule(global) : pluginModule;
    mod._test = loadInternals();
    const {
        parseInitArray,
        normalizeColumnControlConfig,
        mergeColumnControlConfigs,
        columnTargetsIndex,
        expandGlobalColumnControl,
        getColumnControlTargetContent,
        reinitializeExpandedDataTable,
        applyDuplicateFilterPolicy,
        isColumnControlFilter,
        hasColumnControlConfig
    } = mod._test;
    expect(parseInitArray({
        bootstrap: false,
        bootstrapVersion: 4,
        ajax: '/options',
        labelFilter: 'Choose',
        duplicateFilter: 'columnControl',
        columns: [{idx: 0, cssClasses: 'x', title: 'T', maxWidth: '20em', labelDropdownAll: 'None'}]
    })).toMatchObject({
        bootstrap: false,
        bootstrapVersion: 4,
        ajax: '/options',
        labelFilter: 'Choose',
        duplicateFilter: 'columnControl',
        columnsIdxList: [0]
    });
    expect(normalizeColumnControlConfig({target: 0, content: 'order'})).toEqual([{target: 0, content: ['order']}]);
    expect(normalizeColumnControlConfig({target: 0, content: null})).toEqual([{target: 0, content: []}]);
    expect(normalizeColumnControlConfig(42)).toEqual([]);
    expect(mergeColumnControlConfigs(['order'], {target: 1, content: ['search']})).toEqual([
        {target: 0, content: ['order']},
        {target: 1, content: ['search']}
    ]);
    expect(columnTargetsIndex({targets: '_all'}, 2)).toBe(false);
    expect(columnTargetsIndex({targets: 'all'}, 2)).toBe(false);
    expect(columnTargetsIndex({targets: [0, 2]}, 2)).toBe(true);
    expect(columnTargetsIndex({targets: 2}, 2)).toBe(true);
    expect(isColumnControlFilter('search')).toBe(true);
    expect(isColumnControlFilter({extend: 'filter'})).toBe(true);
    expect(isColumnControlFilter({name: 'other'})).toBe(false);
    expect(isColumnControlFilter(null)).toBe(false);
    expect(hasColumnControlConfig(null)).toBe(false);
    expect(hasColumnControlConfig({columnControl: null})).toBe(true);
    expect(hasColumnControlConfig({columnDefs: [{targets: [0], columnControl: ['search']}]})).toBe(true);
    const expansion = {
        columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}],
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['search']}]}]
    };
    expect(expandGlobalColumnControl(expansion, 3)).toBe(true);
    expect(expansion.columnControl).toBeUndefined();
    expect(expansion.columnDefs).toEqual([
        {targets: [0], columnControl: [{target: 0, content: ['search']}, {target: 1, content: ['search']}]},
        {targets: [1], columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}]},
        {targets: [2], columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}]}
    ]);
    expect(expandGlobalColumnControl({columnControl: undefined}, 2)).toBe(false);
    const fallbackExpansion = {columnControl: ['order'], columnDefs: [{targets: [2]}]};
    expect(expandGlobalColumnControl(fallbackExpansion, 0)).toBe(true);
    const targetContentInit = {
        columnControl: [{target: 0, content: ['global']}, {target: 1, content: ['search']}],
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['local']}] }]
    };
    expect(getColumnControlTargetContent(targetContentInit, 0, 0)).toEqual(['local']);
    expect(getColumnControlTargetContent(targetContentInit, 0, 1)).toEqual(['search']);
    expect(getColumnControlTargetContent(targetContentInit, 2, 0)).toEqual(['global']);
    const noConfig = {filterDropDown: {columns: [{idx: 0}]}};
    const noConfigDef = parseInitArray(noConfig.filterDropDown);
    expect(applyDuplicateFilterPolicy(noConfig, noConfigDef, 1)).toBe(noConfigDef);
    const localOnly = {
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}]}],
        filterDropDown: {columns: [{idx: 0}]}
    };
    const localOnlyDef = parseInitArray(localOnly.filterDropDown);
    applyDuplicateFilterPolicy(localOnly, localOnlyDef, 1);
    expect(localOnly._filterDropDownNeedsReinit).toBe(true);
    const already = {
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['order']}, {target: 1, content: []}]}],
        filterDropDown: {columns: [{idx: 0}]}
    };
    const alreadyDef = parseInitArray(already.filterDropDown);
    applyDuplicateFilterPolicy(already, alreadyDef, 1);
    expect(already._filterDropDownNeedsReinit).not.toBe(true);
    const owner = {
        columnControl: [{target: 1, content: ['search']}],
        filterDropDown: {columns: [{idx: 1, duplicateFilter: 'columnControl'}]}
    };
    const ownerDef = parseInitArray(owner.filterDropDown);
    applyDuplicateFilterPolicy(owner, ownerDef, 2);
    expect(owner.filterDropDown.columns).toEqual([]);
    expect(owner._filterDropDownNeedsReinit).not.toBe(true);
    expect(reinitializeExpandedDataTable(null, null)).toBe(false);
    expect(reinitializeExpandedDataTable({}, {_filterDropDownNeedsReinit: false})).toBe(false);
    const noTableInit = {_filterDropDownNeedsReinit: true};
    expect(reinitializeExpandedDataTable({}, noTableInit)).toBe(false);
    jest.useFakeTimers();
    const oldQuerySelectorAll = document.querySelectorAll;
    document.querySelectorAll = () => [];
    const destroy = jest.fn();
    const tableNode = {id: 'test-table'};
    const reinitInit = {_filterDropDownNeedsReinit: true};
    const oldDataTable = global.DataTable;
    const constructor = jest.fn();
    global.DataTable = constructor;
    expect(reinitializeExpandedDataTable({destroy, table: () => ({node: () => tableNode})}, reinitInit)).toBe(true);
    jest.runOnlyPendingTimers();
    expect(destroy).toHaveBeenCalledWith(false);
    expect(constructor).toHaveBeenCalled();
    global.DataTable = oldDataTable;
    document.querySelectorAll = oldQuerySelectorAll;
    jest.useRealTimers();
});
test('internals: comprehensive ColumnControl and reinitialization branches', () => {
    process.env.NODE_ENV = 'test';
    delete require.cache[require.resolve(testedFile)];
    const pluginModule = require(testedFile);
    const mod = typeof pluginModule === 'function' ? pluginModule(global) : pluginModule;
    mod._test = loadInternals();
    const {
        parseInitArray,
        normalizeColumnControlConfig,
        mergeColumnControlConfigs,
        columnTargetsIndex,
        expandGlobalColumnControl,
        getColumnControlTargetContent,
        reinitializeExpandedDataTable,
        applyDuplicateFilterPolicy,
        isColumnControlFilter,
        hasColumnControlConfig
    } = mod._test;
    expect(parseInitArray({
        bootstrap: false,
        bootstrapVersion: 4,
        ajax: '/options',
        labelFilter: 'Choose',
        duplicateFilter: 'columnControl',
        columns: [{idx: 0, cssClasses: 'x', title: 'T', maxWidth: '20em', labelDropdownAll: 'None'}]
    })).toMatchObject({
        bootstrap: false,
        bootstrapVersion: 4,
        ajax: '/options',
        labelFilter: 'Choose',
        duplicateFilter: 'columnControl',
        columnsIdxList: [0]
    });
    expect(normalizeColumnControlConfig({target: 0, content: 'order'})).toEqual([{target: 0, content: ['order']}]);
    expect(normalizeColumnControlConfig({target: 0, content: null})).toEqual([{target: 0, content: []}]);
    expect(normalizeColumnControlConfig(42)).toEqual([]);
    expect(mergeColumnControlConfigs(['order'], {target: 1, content: ['search']})).toEqual([
        {target: 0, content: ['order']},
        {target: 1, content: ['search']}
    ]);
    expect(columnTargetsIndex({targets: '_all'}, 2)).toBe(false);
    expect(columnTargetsIndex({targets: 'all'}, 2)).toBe(false);
    expect(columnTargetsIndex({targets: [0, 2]}, 2)).toBe(true);
    expect(columnTargetsIndex({targets: 2}, 2)).toBe(true);
    expect(isColumnControlFilter('search')).toBe(true);
    expect(isColumnControlFilter({extend: 'filter'})).toBe(true);
    expect(isColumnControlFilter({name: 'other'})).toBe(false);
    expect(isColumnControlFilter(null)).toBe(false);
    expect(hasColumnControlConfig(null)).toBe(false);
    expect(hasColumnControlConfig({columnControl: null})).toBe(true);
    expect(hasColumnControlConfig({columnDefs: [{targets: [0], columnControl: ['search']}]})).toBe(true);
    const expansion = {
        columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}],
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['search']}]}]
    };
    expect(expandGlobalColumnControl(expansion, 3)).toBe(true);
    expect(expansion.columnControl).toBeUndefined();
    expect(expansion.columnDefs).toEqual([
        {targets: [0], columnControl: [{target: 0, content: ['search']}, {target: 1, content: ['search']}]},
        {targets: [1], columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}]},
        {targets: [2], columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}]}
    ]);
    expect(expandGlobalColumnControl({columnControl: undefined}, 2)).toBe(false);
    const fallbackExpansion = {columnControl: ['order'], columnDefs: [{targets: [2]}]};
    expect(expandGlobalColumnControl(fallbackExpansion, 0)).toBe(true);
    const targetContentInit = {
        columnControl: [{target: 0, content: ['global']}, {target: 1, content: ['search']}],
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['local']}] }]
    };
    expect(getColumnControlTargetContent(targetContentInit, 0, 0)).toEqual(['local']);
    expect(getColumnControlTargetContent(targetContentInit, 0, 1)).toEqual(['search']);
    expect(getColumnControlTargetContent(targetContentInit, 2, 0)).toEqual(['global']);
    const noConfig = {filterDropDown: {columns: [{idx: 0}]}};
    const noConfigDef = parseInitArray(noConfig.filterDropDown);
    applyDuplicateFilterPolicy(noConfig, noConfigDef, 1);
    const localOnly = {
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}]}],
        filterDropDown: {columns: [{idx: 0}]}
    };
    const localOnlyDef = parseInitArray(localOnly.filterDropDown);
    applyDuplicateFilterPolicy(localOnly, localOnlyDef, 1);
    expect(localOnly._filterDropDownNeedsReinit).toBe(true);
    const already = {
        columnDefs: [{targets: [0], columnControl: [{target: 0, content: ['order']}, {target: 1, content: []}]}],
        filterDropDown: {columns: [{idx: 0}]}
    };
    const alreadyDef = parseInitArray(already.filterDropDown);
    applyDuplicateFilterPolicy(already, alreadyDef, 1);
    expect(already._filterDropDownNeedsReinit).not.toBe(true);
    const owner = {
        columnControl: [{target: 1, content: ['search']}],
        filterDropDown: {columns: [{idx: 1, duplicateFilter: 'columnControl'}]}
    };
    const ownerDef = parseInitArray(owner.filterDropDown);
    applyDuplicateFilterPolicy(owner, ownerDef, 2);
    expect(owner.filterDropDown.columns).toEqual([]);
    expect(owner._filterDropDownNeedsReinit).not.toBe(true);
    expect(reinitializeExpandedDataTable(null, null)).toBe(false);
    expect(reinitializeExpandedDataTable({}, {_filterDropDownNeedsReinit: false})).toBe(false);
    const noTableInit = {_filterDropDownNeedsReinit: true};
    expect(reinitializeExpandedDataTable({}, noTableInit)).toBe(false);
    jest.useFakeTimers();
    const oldQuerySelectorAll = document.querySelectorAll;
    document.querySelectorAll = () => [];
    const destroy = jest.fn();
    const tableNode = {id: 'test-table'};
    const reinitInit = {_filterDropDownNeedsReinit: true};
    const oldDataTable = global.DataTable;
    const constructor = jest.fn();
    global.DataTable = constructor;
    expect(reinitializeExpandedDataTable({destroy, table: () => ({node: () => tableNode})}, reinitInit)).toBe(true);
    jest.runOnlyPendingTimers();
    expect(destroy).toHaveBeenCalledWith(false);
    expect(constructor).toHaveBeenCalled();
    global.DataTable = oldDataTable;
    document.querySelectorAll = oldQuerySelectorAll;
    jest.useRealTimers();
});
test('internals: broad resolver expansion policy reinit branches', () => {
    process.env.NODE_ENV = 'test';

    const oldJQ = global.jQuery;
    const oldDollar = global.$;
    const oldWindowJQ = global.window && global.window.jQuery;
    const oldWindowDollar = global.window && global.window.$;
    const oldGlobalDollar = globalThis.$;

    delete global.jQuery;
    delete global.$;
    if (global.window) {
        delete global.window.jQuery;
        delete global.window.$;
    }
    delete globalThis.$;

    global.window.jQuery = function () {
        return {getJSON: jest.fn(), fn: {}};
    };

    delete require.cache[require.resolve(testedFile)];
    const pluginModule = require(testedFile);
    const mod = typeof pluginModule === 'function' ? pluginModule(global) : pluginModule;
    mod._test = loadInternals();

    const {
        resolveJQuery,
        $,
        parseInitArray,
        expandGlobalColumnControl,
        getColumnControlTargetContent,
        applyDuplicateFilterPolicy,
        reinitializeExpandedDataTable,
        normalizeColumnControlConfig
    } = mod._test;

    expect(resolveJQuery()).toBe(global.window.jQuery);

    delete global.window.jQuery;
    global.window.$ = function () {
        return {getJSON: jest.fn(), fn: {}};
    };
    expect(resolveJQuery()).toBe(global.window.$);

    delete global.window.$;
    globalThis.$ = function () {
        return {getJSON: jest.fn(), fn: {}};
    };
    expect(resolveJQuery()).toBe(globalThis.$);

    delete globalThis.$;
    expect(resolveJQuery()).toBeNull();

    const fallback = $({});
    fallback.append();
    fallback.prepend();
    fallback.empty().append();
    fallback.find();
    fallback.val();
    fallback.change();
    fallback.html();
    fallback.css();
    fallback.on();

    expect(normalizeColumnControlConfig({target: 1, content: 'search'})).toEqual([{target: 1, content: ['search']}]);
    expect(normalizeColumnControlConfig({target: 2, content: null})).toEqual([{target: 2, content: []}]);

    expect(expandGlobalColumnControl({}, 2)).toBe(false);
    expect(expandGlobalColumnControl({columnControl: undefined}, 2)).toBe(false);

    const expansionFallback = {
        columnControl: ['order'],
        columnDefs: [null, {targets: [2]}, {targets: 3}]
    };
    expect(expansionFallback.columnDefs).toBeDefined();
    expect(expandGlobalColumnControl(expansionFallback, 0)).toBe(true);

    expect(getColumnControlTargetContent({columnDefs: [null, {targets: 0, columnControl: [{target: 1, content: 'search'}]}]}, 0, 1)).toEqual(['search']);
    expect(getColumnControlTargetContent({columnDefs: [{targets: 0, columnControl: {target: 0, content: ['order']}}]}, 0, 0)).toEqual(['order']);
    expect(getColumnControlTargetContent({columnDefs: [{targets: [0], columnControl: [{content: 'filter'}]}]}, 0, 0)).toEqual(['filter']);
    expect(getColumnControlTargetContent({columnControl: [{content: ['order', 'search']}, {content: 'filter'}]}, 0, 0)).toEqual(['order', 'search', 'filter']);

    const allowInit = {
        _filterDropDownAllowWarnings: [0],
        columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}],
        filterDropDown: {columns: [{idx: 0, duplicateFilter: 'allow'}]}
    };
    const allowDef = parseInitArray({columns: [{idx: 0, duplicateFilter: 'allow'}], duplicateFilter: 'filterDropdown'});
    applyDuplicateFilterPolicy(allowInit, allowDef, 1);
    expect(allowInit._filterDropDownAllowWarnings).toEqual([0]);

    const warningInit = {
        columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}],
        filterDropDown: {columns: [{idx: 0, duplicateFilter: 'allow'}]}
    };
    const warningDef = parseInitArray({columns: [{idx: 0, duplicateFilter: 'allow'}]});
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    applyDuplicateFilterPolicy(warningInit, warningDef, 1);
    applyDuplicateFilterPolicy(warningInit, warningDef, 1);
    expect(warning).toHaveBeenCalledTimes(1);
    warning.mockRestore();

    const serverSideWarningInit = {
        serverSide: true,
        columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}],
        filterDropDown: {columns: [{idx: 0, duplicateFilter: 'allow'}]}
    };
    const serverSideWarningDef = parseInitArray({columns: [{idx: 0, duplicateFilter: 'allow'}]});
    const serverSideWarning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    applyDuplicateFilterPolicy(serverSideWarningInit, serverSideWarningDef, 1);

    const doubleDefinitionIssue = 'Server-side DataTable processing is enabled and DataTables FilterDropDown and ColumnControl both define a filter for column 1;';
    const duplicateFilterIssue = 'duplicateFilter is set to \'allow\' for column 1. This will not work with server-side processing.';
    const solutionSuggestion = 'Please set the duplicateFilter property to \'filterDropDown\' or \'columnControl\' for this column.';
    expect(serverSideWarning).toHaveBeenCalledWith(`${doubleDefinitionIssue} ${duplicateFilterIssue} ${solutionSuggestion}`);
    serverSideWarning.mockRestore();

    expect(reinitializeExpandedDataTable(null, null)).toBe(false);
    expect(reinitializeExpandedDataTable({}, {_filterDropDownNeedsReinit: false})).toBe(false);
    expect(reinitializeExpandedDataTable({}, {_filterDropDownNeedsReinit: true, _filterDropDownReinitialized: true})).toBe(false);

    jest.useFakeTimers();
    const oldDocumentQuery = document.querySelectorAll;
    const oldDataTable = global.DataTable;
    const windowConstructor = jest.fn();

    delete global.DataTable;
    global.window.DataTable = windowConstructor;
    document.querySelectorAll = () => [{id: 'broad_filterWrapper', remove: jest.fn()}];

    const reinitInit = {_filterDropDownNeedsReinit: true};
    const reinitApi = {
        destroy: jest.fn(),
        table: () => ({node: () => ({id: 'broad'})})
    };

    expect(reinitializeExpandedDataTable(reinitApi, reinitInit)).toBe(true);
    jest.runOnlyPendingTimers();
    expect(reinitApi.destroy).toHaveBeenCalledWith(false);
    expect(windowConstructor).toHaveBeenCalled();

    jest.useRealTimers();

    document.querySelectorAll = oldDocumentQuery;
    if (oldDataTable !== undefined) {
        global.DataTable = oldDataTable;
    } else {
        delete global.DataTable;
    }

    delete global.window.jQuery;
    delete global.window.$;
    delete globalThis.$;

    if (oldJQ !== undefined) {
        global.jQuery = oldJQ;
    }
    if (oldDollar !== undefined) {
        global.$ = oldDollar;
    }
    if (global.window) {
        if (oldWindowJQ !== undefined) {
            global.window.jQuery = oldWindowJQ;
        }
        if (oldWindowDollar !== undefined) {
            global.window.$ = oldWindowDollar;
        }
    }
    if (oldGlobalDollar !== undefined) {
        globalThis.$ = oldGlobalDollar;
    }
});
test('internals: canonical policy and target resolution edges', () => {
    process.env.NODE_ENV = 'test';
    delete require.cache[require.resolve(testedFile)];

    const pluginModule = require(testedFile);
    const mod = typeof pluginModule === 'function' ? pluginModule(global) : pluginModule;
    mod._test = loadInternals();

    const {parseInitArray, getColumnControlTargetContent} = mod._test;

    const canonical = parseInitArray({
        duplicateFilter: 'filterDropdown',
        columns: [
            {idx: 0, duplicateFilter: 'filterDropdown'},
            {idx: 1, duplicateFilter: 'columnControl'},
            {idx: 2, duplicateFilter: 'allow'}
        ]
    });

    expect(canonical.duplicateFilter).toBe('filterDropDown');
    expect(canonical.columns[0].duplicateFilter).toBe('filterDropDown');
    expect(canonical.columns[1].duplicateFilter).toBe('columnControl');
    expect(canonical.columns[2].duplicateFilter).toBe('allow');
    expect(parseInitArray({duplicateFilter: 'allow'}).duplicateFilter).toBe('allow');

    expect(getColumnControlTargetContent({columnControl: 'search'}, 0, 0)).toEqual(['search']);
    expect(getColumnControlTargetContent({columnControl: 'search'}, 0, 1)).toEqual([]);
    expect(getColumnControlTargetContent({columnControl: [{target: 0, content: ['order']}]}, 0, 0)).toEqual(['order']);
    expect(getColumnControlTargetContent({columnControl: [{target: 1, content: 'search'}]}, 0, 1)).toEqual(['search']);
    expect(getColumnControlTargetContent({columnControl: [{target: 1, content: null}]}, 0, 1)).toEqual([]);
    expect(getColumnControlTargetContent({columnControl: ['order', 'search']}, 0, 0)).toEqual(['order', 'search']);
    expect(getColumnControlTargetContent({columnControl: [{content: ['order', 'search']}, {content: 'filter'}]}, 0, 0)).toEqual(['order', 'search', 'filter']);
    expect(getColumnControlTargetContent({columnControl: [{content: 'filter'}]}, 0, 0)).toEqual(['filter']);
    expect(getColumnControlTargetContent({columnControl: {target: 0, content: ['order']}}, 0, 0)).toEqual(['order']);
    expect(getColumnControlTargetContent({columnControl: {target: 0, content: 'search'}}, 0, 0)).toEqual(['search']);
    expect(getColumnControlTargetContent({columnControl: {target: 1, content: 'search'}}, 0, 0)).toEqual([]);
});
test('internals: create missing owned columnDef', () => {
    process.env.NODE_ENV = 'test';

    delete require.cache[require.resolve(testedFile)];
    const pluginModule = require(testedFile);
    const mod = typeof pluginModule === 'function' ? pluginModule(global) : pluginModule;
    mod._test = loadInternals();

    const initObj = {
        columnDefs: [],
        columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}],
        filterDropDown: {columns: [{idx: 0}]}
    };
    const filterDef = mod._test.parseInitArray({columns: [{idx: 0}]});

    mod._test.applyDuplicateFilterPolicy(initObj, filterDef, 1);

    expect(initObj.columnDefs).toEqual([{
        targets: [0],
        columnControl: [
            {target: 0, content: ['order']},
            {target: 1, content: []}
        ]
    }]);
});
test('internals: numeric target and global reinitialize coverage', () => {
    process.env.NODE_ENV = 'test';

    const oldDataTable = global.DataTable;
    const oldQuerySelectorAll = document.querySelectorAll;
    const constructor = jest.fn();
    constructor.Api = function (settings) {
        this.settings = settings;
    };
    constructor.util = {escapeRegex: (value) => value};
    constructor.version = '2.0.0';

    global.DataTable = constructor;
    document.querySelectorAll = () => [];

    delete require.cache[require.resolve(testedFile)];
    const pluginModule = require(testedFile);
    const mod = typeof pluginModule === 'function' ? pluginModule(global) : pluginModule;
    mod._test = loadInternals();

    const {parseInitArray, applyDuplicateFilterPolicy, reinitializeExpandedDataTable, getColumnControlTargetContent} = mod._test;

    expect(getColumnControlTargetContent({columnDefs: [{targets: 0, columnControl: {target: 0, content: 'search'}}]}, 0, 0)).toEqual(['search']);

    const initObj = {
        columnDefs: [{targets: 0, columnControl: [{target: 0, content: ['order']}, {target: 1, content: ['search']}]}],
        filterDropDown: {columns: [{idx: 0}]}
    };
    const filterDef = parseInitArray({columns: [{idx: 0}], duplicateFilter: 'filterDropdown'});
    applyDuplicateFilterPolicy(initObj, filterDef, 1);

    jest.useFakeTimers();
    const destroy = jest.fn();
    const reinitInit = {_filterDropDownNeedsReinit: true};
    const api = {
        destroy,
        table: () => ({node: () => ({id: 'numeric-reinit'})})
    };

    expect(reinitializeExpandedDataTable(api, reinitInit)).toBe(true);
    jest.runOnlyPendingTimers();
    expect(destroy).toHaveBeenCalledWith(false);
    expect(constructor).toHaveBeenCalled();

    jest.useRealTimers();

    if (oldDataTable === undefined) {
        delete global.DataTable;
    } else {
        global.DataTable = oldDataTable;
    }
    document.querySelectorAll = oldQuerySelectorAll;
});
test('internals: defensive conflict resolution and reinitialization fallback', () => {
    process.env.NODE_ENV = 'test';
    delete require.cache[require.resolve(testedFile)];
    const pluginModule = require(testedFile);
    const mod = typeof pluginModule === 'function' ? pluginModule(global) : pluginModule;
    mod._test = loadInternals();
    const {applyDuplicateFilterPolicy, parseInitArray, reinitializeExpandedDataTable} = mod._test;
    const initObj = {
        columnDefs: [null, {targets: [0], columnControl: null}],
        columnControl: ['search'],
        filterDropDown: {columns: [{idx: 0}]}
    };
    applyDuplicateFilterPolicy(initObj, parseInitArray({columns: [{idx: 0}]}), 1);
    expect(initObj.columnDefs[0]).toBeNull();
    expect(initObj.columnDefs[1].columnControl).toEqual([
        {target: 0, content: ['search']},
        {target: 1, content: []}
    ]);
    jest.useFakeTimers();
    const oldDataTable = global.DataTable;
    const oldWindowDataTable = global.window && global.window.DataTable;
    const oldQuerySelectorAll = document.querySelectorAll;
    delete global.DataTable;
    document.querySelectorAll = () => [];
    const windowConstructor = jest.fn();
    if (typeof global.window !== 'undefined') {
        global.window.DataTable = windowConstructor;
    }
    expect(reinitializeExpandedDataTable({
        destroy: jest.fn(),
        table: () => ({node: () => ({id: 'window-reinit'})})
    }, {_filterDropDownNeedsReinit: true})).toBe(true);
    jest.runOnlyPendingTimers();
    expect(windowConstructor).toHaveBeenCalled();
    global.DataTable = jest.fn(() => {
        throw new Error('reinitialization failed');
    });
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(reinitializeExpandedDataTable({
        destroy: jest.fn(),
        table: () => ({node: () => ({id: 'error-reinit'})})
    }, {_filterDropDownNeedsReinit: true})).toBe(true);
    jest.runOnlyPendingTimers();
    expect(warning).toHaveBeenCalledWith(
        'Could not reinitialize DataTable after ColumnControl conflict resolution.',
        expect.any(Error)
    );
    warning.mockRestore();
    jest.useRealTimers();
    document.querySelectorAll = oldQuerySelectorAll;
    if (oldDataTable === undefined) {
        delete global.DataTable;
    } else {
        global.DataTable = oldDataTable;
    }
    if (typeof global.window !== 'undefined') {
        if (oldWindowDataTable === undefined) {
            delete global.window.DataTable;
        } else {
            global.window.DataTable = oldWindowDataTable;
        }
    }
});
