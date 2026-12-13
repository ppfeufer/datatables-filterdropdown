/*!
 * DataTables - filterDropDown plugin (modernized fork by Peter Pfeufer)
 *
 * @version 0.0.7
 * @author Peter Pfeufer
 * @license GPL-3.0 or later
 * @link https://github.com/ppfeufer/datatables-filterdropdown
 *
 * Description: This plugin adds a filter dropdown to DataTables columns,
 *              allowing users to filter the table based on unique values in each column.
 *              It supports both client-side and server-side processing, and is
 *              compatible with different versions of DataTables.
 *
 * Original Plugin:
 * Author: Erik Kalkoken
 * Created: 08/28/2017
 * GitHub: https://github.com/ErikKalkoken/filterDropDown
 **/

/* global define */

/*
 * datatables-filterdropdown
 * DataTables extension wrapper (compatible with DataTables 2/3 and jQuery integration)
 * This file exports a factory that registers the extension and also attaches it to the
 * global DataTable object when available so it can be used as a normal DataTables
 * plugin (both in ES module environments and classic script includes).
 */

// UMD / module wrapper: support ESM, CommonJS and browser globals
((factory) => {
    'use strict';

    if (typeof define === 'function' && define.amd) {
        // AMD
        define(['datatables.net'], (dt) => {
            return factory(window, document, dt);
        });
    } else if (typeof exports === 'object') {
        // CommonJS
        const cjsRequires = (root) => {
            if (!root.DataTable) {
                require('datatables.net')(root);
            }
        };

        if (typeof window === 'undefined') {
            module.exports = (root) => {
                if (!root) {
                    // CommonJS environments without a window global must pass a
                    // root. This will give an error otherwise
                    root = window;
                }

                cjsRequires(root);

                return factory(root, root.document, root.DataTable);
            };
        } else {
            cjsRequires(window);

            module.exports = factory(window, window.document, window.DataTable);
        }
    } else {
        // Browser
        // istanbul ignore next
        factory(window, document, window.DataTable);
    }
})((window, document, DataTable) => { // jshint ignore:line
    'use strict';

    const version = '0.0.7';

    /**
     * Resolve the jQuery object from the global scope, supporting both jQuery and non-jQuery environments.
     *
     * @returns {jQuery|HTMLElement|*|null}
     */
    const resolveJQuery = () => {
        if (typeof jQuery === 'function') {
            return jQuery;
        }

        /* istanbul ignore next */
        if (typeof window !== 'undefined' && typeof window.jQuery === 'function') {
            return window.jQuery;
        }

        /* istanbul ignore next */
        if (typeof window !== 'undefined' && typeof window.$ === 'function') {
            return window.$;
        }

        /* istanbul ignore next */
        if (typeof globalThis !== 'undefined' && typeof globalThis.$ === 'function') {
            return globalThis.$;
        }

        return null;
    };

    /**
     * A minimal jQuery-like wrapper for DOM manipulation and event handling, used internally by the filterDropDown plugin.
     * This wrapper provides a subset of jQuery functionality, allowing the plugin to work in environments where jQuery is not available.
     *
     * @param selector
     * @returns {*|{append: function(), prepend: function(), empty: function(): {append: function()}, find: function(): {map: function(): {get: function(): []}}, val: function(): string, change: function(), html: function(): string, css: function(), on: function()}}
     */
    const $ = (selector) => {
        const jq = resolveJQuery();

        if (jq) {
            return jq(selector);
        }

        /* istanbul ignore next */
        return {
            append: () => {},
            prepend: () => {},
            empty: () => ({append: () => {}}),
            find: () => ({map: () => ({get: () => []})}),
            val: () => '',
            change: () => {},
            html: () => '',
            css: () => {},
            on: () => {}
        };
    };

    $.getJSON = (url, callback) => {
        const jq = resolveJQuery();

        if (jq && typeof jq.getJSON === 'function') {
            jq.getJSON(url, callback);
        }
    };

    /**
     * Default settings for the filterDropDown plugin.
     * These defaults can be overridden by providing a custom initialization object when initializing the DataTable.
     *
     * @type {function(): {filterDef: {ajax: null, bootstrapVersion: number, columns: [], labelFilter: string}, columnDef: {labelDropdownAll: string, maxWidth: null, title: null}}}
     * @private
     */
    const _defaults = () => {
        return {
            filterDef: {
                ajax: null,
                bootstrap: true,
                bootstrapVersion: 5,
                columns: [],
                duplicateFilter: 'filterDropDown',
                labelFilter: 'Filter by' // Please set this explicitly, so it can be translated
            },
            columnDef: {
                cssClasses: null,
                labelDropdownAll: 'All', // Please set this explicitly, so it can be translated
                maxWidth: null,
                title: null,
                duplicateFilter: null
            }
        };
    };

    /**
     * DataTables compatibility helpers
     * Provides a unified way to access DataTables API and utilities, supporting both jQuery and global DataTable usage patterns, as well as version checks.
     *
     * @type {{apiFromSettings: function(*): (*|null), escapeRegex: function(*): (*), version: function(): (*|null), isV2: function(): (null|*)}}
     */
    const dtCompat = (() => {
        const hasJQueryDT = typeof jQuery !== 'undefined' && jQuery.fn && jQuery.fn.dataTable;
        const hasGlobalDT = typeof DataTable !== 'undefined' && DataTable;

        return {
            /**
             * Get the DataTables API instance from the settings object, supporting both jQuery and global DataTable usage patterns.
             *
             * @param settings
             * @returns {*|null}
             */
            apiFromSettings: (settings) => {
                // Global/Native DataTables API
                if (hasGlobalDT && DataTable.Api) {
                    return new DataTable.Api(settings);
                }

                // jQuery DataTables API
                if (hasJQueryDT && jQuery.fn.dataTable.Api) {
                    return new jQuery.fn.dataTable.Api(settings);
                }

                console.warn('DataTables not found or unsupported API.'); // graceful fallback

                return null;
            },

            /**
             * Escape a string for use in a regular expression, supporting both jQuery and global DataTable usage patterns.
             *
             * @param str
             * @returns {string|*|string|string}
             */
            escapeRegex: (str) => {
                if (hasGlobalDT && DataTable.util && DataTable.util.escapeRegex) {
                    return DataTable.util.escapeRegex(str);
                }

                // istanbul ignore next
                if (hasJQueryDT && jQuery.fn.dataTable && jQuery.fn.dataTable.util && jQuery.fn.dataTable.util.escapeRegex) {
                    return jQuery.fn.dataTable.util.escapeRegex(str);
                }

                // Fallback: simple escape (not full DataTables behavior but safer than nothing)
                return str ? String(str).replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') : '';
            },

            /**
             * Get the version of DataTables, supporting both jQuery and global DataTable usage patterns.
             *
             * @returns {*|null|string}
             */
            version: () => {
                if (hasJQueryDT && jQuery.fn.dataTable && jQuery.fn.dataTable.version) {
                    return jQuery.fn.dataTable.version;
                }

                if (hasGlobalDT && DataTable && DataTable.version) {
                    return DataTable.version;
                }

                return null;
            },

            /**
             * Check if the DataTables version is 2 or higher, supporting both jQuery and global DataTable usage patterns.
             *
             * @returns {boolean|null}
             */
            isV2: () => {
                const v = (typeof DataTable !== 'undefined' && DataTable && DataTable.version) || (typeof jQuery !== 'undefined' && jQuery.fn && jQuery.fn.dataTable && jQuery.fn.dataTable.version);

                if (!v) {
                    return null;
                }

                const major = parseInt(String(v).split('.')[0], 10);

                return !isNaN(major) && major >= 2;
            }
        };
    })();

    /**
     * Get the DataTables API instance from the settings object, caching it for future use.
     *
     * @param {object} settings - The DataTables settings object.
     * @returns {*|null} - The DataTables API instance or null if not available.
     * @private
     */
    const _apiFromSettingsCached = (settings) => {
        if (!settings) {
            return null;
        }

        // Use an unlikely property name to avoid collisions with DataTables
        // internals. Store the API instance once per settings object.
        if (!settings._filterDropDownApi) {
            settings._filterDropDownApi = dtCompat.apiFromSettings(settings);
        }

        return settings._filterDropDownApi;
    };

    /**
     * Set the select UI from the column's current search (handles stateSave restore)
     *
     * @param select
     * @param column
     */
    const setSelectFromColumnSearch = (select, column) => {
        if (!select || !column) {
            return;
        }

        const $select = $(select);
        const currentSearch = column.search(); // may be '' or a regex string like ^value$

        if (!currentSearch) {
            // nothing to restore
            return;
        }

        // Try to find a matching option by comparing DataTables escaped option -> ^escaped$
        const options = $select.find('option').map((_, option) => {
            void _; // Void unused variable

            return $(option).val();
        }).get();

        for (let i = 0; i < options.length; i++) {
            const opt = options[i];

            if (opt === '') {
                continue;
            }

            const escaped = dtCompat.escapeRegex(opt);

            if (`^${escaped}$` === currentSearch || opt === currentSearch) {
                $select.val(opt);

                return;
            }
        }

        // If not found among options, try to extract a raw value from a pattern like ^...$
        const m = currentSearch.match(/^\^(.*)\$$/);
        const raw = m ? m[1].replace(/\\(.)/g, '$1') : currentSearch.replace(/\\(.)/g, '$1');

        if (raw) {
            // append the missing option so UI reflects saved state
            $select.append(`<option value="${raw}">${raw}</option>`);
            $select.val(raw);
        }
    };

    /**
     * Parse initialization array and returns filterDef array to faster and easy use,
     * also sets defaults for properties that are not set
     *
     * @param initArray
     * @returns {{columns: Array, columnsIdxList: Array, bootstrapVersion: number,ajax: null, labelFilter: string}}
     */
    const parseInitArray = (initArray) => {
        // Start with a copy of the default filter definition
        const filterDef = {
            ..._defaults().filterDef,
            columnsIdxList: [] // Initialize columnsIdxList as an empty array
        };
        const duplicateFilterValues = ['filterDropdown', 'filterDropDown', 'columnControl', 'allow'];

        // Set filter properties if they have been defined otherwise the defaults will be used
        // Set bootstrap if defined and is a boolean
        if ('bootstrap' in initArray && typeof initArray.bootstrap === 'boolean') {
            filterDef.bootstrap = initArray.bootstrap;
        }

        // Set bootstrapVersion if defined and is a number
        if ('bootstrapVersion' in initArray && typeof initArray.bootstrapVersion === 'number') {
            filterDef.bootstrapVersion = initArray.bootstrapVersion;
        }

        // Set ajax if defined and is a string
        if ('ajax' in initArray && typeof initArray.ajax === 'string') {
            filterDef.ajax = initArray.ajax;
        }

        // Set labelFilter if defined and is a string
        if ('labelFilter' in initArray && typeof initArray.labelFilter === 'string') {
            filterDef.labelFilter = initArray.labelFilter;
        }

        if ('duplicateFilter' in initArray && duplicateFilterValues.includes(initArray.duplicateFilter)) {
            if (initArray.duplicateFilter.toLowerCase() === 'filterdropdown') {
                filterDef.duplicateFilter = 'filterDropDown';
            } else if (initArray.duplicateFilter.toLowerCase() === 'columncontrol') {
                filterDef.duplicateFilter = 'columnControl';
            } else {
                filterDef.duplicateFilter = initArray.duplicateFilter;
            }
        }

        // Add definition for each column
        if ('columns' in initArray) {
            initArray.columns.forEach((initColumn) => {
                if ('idx' in initColumn && typeof initColumn.idx === 'number') {
                    // Initialize column
                    const idx = initColumn.idx;

                    // Start with a copy of the default column definition
                    filterDef.columns[idx] = {..._defaults().columnDef};

                    // Add to a list of indices in the same order they appear in the init array
                    filterDef.columnsIdxList.push(idx);

                    // Set column properties if they have been defined otherwise the defaults will be used
                    // Set cssClasses if defined and is a string
                    if ('cssClasses' in initColumn && typeof initColumn.cssClasses === 'string') {
                        filterDef.columns[idx].cssClasses = initColumn.cssClasses;
                    }

                    // Set title if defined and is a string
                    if ('title' in initColumn && typeof initColumn.title === 'string') {
                        filterDef.columns[idx].title = initColumn.title;
                    }

                    // Set maxWidth if defined and is a string
                    if ('maxWidth' in initColumn && typeof initColumn.maxWidth === 'string') {
                        filterDef.columns[idx].maxWidth = initColumn.maxWidth;
                    }

                    // Set labelDropdownAll if defined and is a string
                    if ('labelDropdownAll' in initColumn && typeof initColumn.labelDropdownAll === 'string') {
                        filterDef.columns[idx].labelDropdownAll = initColumn.labelDropdownAll;
                    }

                    if ('duplicateFilter' in initColumn && duplicateFilterValues.includes(initColumn.duplicateFilter)) {
                        if (initColumn.duplicateFilter.toLowerCase() === 'filterdropdown') {
                            filterDef.columns[idx].duplicateFilter = 'filterDropDown';
                        } else if (initColumn.duplicateFilter.toLowerCase() === 'columncontrol') {
                            filterDef.columns[idx].duplicateFilter = 'columnControl';
                        } else {
                            filterDef.columns[idx].duplicateFilter = initColumn.duplicateFilter;
                        }
                    }
                }
            });
        }

        // Normalize duplicateFilter values to ensure consistent spelling and compatibility.
        if (filterDef.duplicateFilter.toLowerCase() === 'filterdropdown') {
            filterDef.duplicateFilter = 'filterDropDown';
        }

        if (filterDef.duplicateFilter.toLowerCase() === 'columncontrol') {
            filterDef.duplicateFilter = 'columnControl';
        }

        for (const columnDef of filterDef.columns) {
            if (columnDef && columnDef.duplicateFilter && columnDef.duplicateFilter.toLowerCase() === 'filterdropdown') {
                columnDef.duplicateFilter = 'filterDropDown';
            }

            if (columnDef && columnDef.duplicateFilter && columnDef.duplicateFilter.toLowerCase() === 'columncontrol') {
                columnDef.duplicateFilter = 'columnControl';
            }
        }

        return filterDef;
    };

    /**
     * Check if the given entry is a column control filter (search or filter type).
     *
     * @param entry
     * @returns {boolean|boolean}
     */
    const isColumnControlFilter = (entry) => {
        const value = typeof entry === 'string' ? entry : entry && (entry.extend || entry.type || entry.name);

        if (typeof value !== 'string') {
            return false;
        }

        const normalized = value.toLowerCase().replace(/[^a-z]/g, '');

        return normalized.includes('search') || normalized.includes('filter') || normalized === 'dropdown' || normalized === 'searchclear' || normalized === 'searchlist';
    };

    /**
     * Check if the given initialization object has a column control configuration.
     *
     * @param initObj
     * @returns {*|boolean}
     */
    const hasColumnControlConfig = (initObj) => {
        if (!initObj || typeof initObj !== 'object') {
            return false;
        }

        if (Array.isArray(initObj.columnControl) || initObj.columnControl !== undefined) {
            return true;
        }

        return Array.isArray(initObj.columnDefs) && initObj.columnDefs.some((column) => column && column.columnControl !== undefined);
    };

    /**
     * Normalize the column control configuration to a consistent format, ensuring that each entry has a target and content array.
     *
     * @param config
     * @returns {*[]|[{target: number, content: string[]}]|[{target: *|number, content: *|*[]}]}
     */
    const normalizeColumnControlConfig = (config) => {
        if (typeof config === 'string') {
            return [{target: 0, content: [config]}];
        }

        if (config && typeof config === 'object' && !Array.isArray(config)) {
            return [{
                target: typeof config.target === 'number' ? config.target : 0,
                content: Array.isArray(config.content) ? config.content : (typeof config.content === 'string' ? [config.content] : [])
            }];
        }

        if (!Array.isArray(config)) {
            return [];
        }

        const plainStrings = config.filter((entry) => typeof entry === 'string');
        const result = [];

        if (plainStrings.length > 0) {
            result.push({target: 0, content: plainStrings});
        }

        for (const entry of config) {
            if (typeof entry !== 'string' && entry && typeof entry === 'object') {
                result.push({
                    target: typeof entry.target === 'number' ? entry.target : 0,
                    content: Array.isArray(entry.content) ? entry.content : (typeof entry.content === 'string' ? [entry.content] : [])
                });
            }
        }

        return result;
    };

    /**
     * Merge the global and local column control configurations, giving precedence to the local configuration for each target.
     *
     * @param globalConfig
     * @param localConfig
     * @returns {{target: *, content: *}[]}
     */
    const mergeColumnControlConfigs = (globalConfig, localConfig) => {
        const merged = new Map();

        normalizeColumnControlConfig(globalConfig).forEach((entry) => {
            merged.set(entry.target, entry.content);
        });
        normalizeColumnControlConfig(localConfig).forEach((entry) => {
            merged.set(entry.target, entry.content);
        });

        return Array.from(merged.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([target, content]) => ({target, content}));
    };

    /**
     * Check if the given column definition entry targets the specified column index.
     *
     * @param entry
     * @param idx
     * @returns {boolean}
     */
    const columnTargetsIndex = (entry, idx) => {
        if (!entry || typeof entry !== 'object') {
            return false;
        }

        if (Array.isArray(entry.targets)) {
            return entry.targets.includes(idx) || entry.targets.includes('_all') || entry.targets.includes('all');
        }

        return entry.targets === idx;
    };

    /**
     * Expand the global column control configuration into individual column definitions, merging with any existing per-column configurations.
     *
     * @param initObj
     * @param columnCount
     * @returns {boolean}
     */
    const expandGlobalColumnControl = (initObj, columnCount) => {
        if (!Object.prototype.hasOwnProperty.call(initObj, 'columnControl')) {
            return false;
        }

        const globalConfig = initObj.columnControl;

        if (globalConfig === undefined) {
            return false;
        }

        initObj.columnDefs = Array.isArray(initObj.columnDefs) ? initObj.columnDefs : [];

        let count = typeof columnCount === 'number' && columnCount >= 0 ? columnCount : 0;

        if (count === 0) {
            count = initObj.columnDefs.reduce((max, entry) => {
                if (!entry || typeof entry !== 'object') {
                    return max;
                }

                if (Array.isArray(entry.targets)) {
                    entry.targets.forEach((target) => {
                        if (typeof target === 'number') {
                            max = Math.max(max, target + 1);
                        }
                    });
                } else if (typeof entry.targets === 'number') {
                    max = Math.max(max, entry.targets + 1);
                }

                return max;
            }, 0);
        }

        let changed = false;

        for (let idx = 0; idx < count; idx++) {
            let columnDef = null;

            for (let defIdx = 0; defIdx < initObj.columnDefs.length; defIdx++) {
                const entry = initObj.columnDefs[defIdx];

                if (columnTargetsIndex(entry, idx)) {
                    columnDef = entry;
                    break;
                }
            }

            if (!columnDef) {
                /* istanbul ignore next */
                columnDef = {targets: [idx]};

                /* istanbul ignore next */
                initObj.columnDefs.push(columnDef);
            }

            columnDef.targets = Array.isArray(columnDef.targets) ? columnDef.targets : [idx];

            const oldConfig = columnDef.columnControl;
            const mergedConfig = mergeColumnControlConfigs(globalConfig, columnDef.columnControl);

            if (JSON.stringify(normalizeColumnControlConfig(oldConfig)) !== JSON.stringify(mergedConfig)) {
                changed = true;
            }

            columnDef.columnControl = mergedConfig;
        }

        delete initObj.columnControl;

        return changed;
    };

    /**
     * Get the content for a specific target from the column control configuration, considering both per-column and global configurations.
     *
     * @param initObj
     * @param idx
     * @param target
     * @returns {[string]|*|[*]|*[]|[*]}
     */
    const getColumnControlTargetContent = (initObj, idx, target) => {
        let columnDef = null;

        if (Array.isArray(initObj.columnDefs)) {
            columnDef = initObj.columnDefs.find((entry) => {
                if (!entry || typeof entry !== 'object') {
                    return false;
                }

                if (Array.isArray(entry.targets)) {
                    return entry.targets.includes(idx) || entry.targets.includes('_all') || entry.targets.includes('all');
                }

                return entry.targets === idx;
            }) || null;
        }

        /**
         * Resolve the content for a specific target from the given configuration, considering both string and object formats.
         *
         * @param config
         * @returns {*|string[]|null|*[]}
         */
        const resolveTarget = (config) => {
            if (typeof config === 'string') {
                return target === 0 ? [config] : null;
            }

            if (Array.isArray(config)) {
                for (const entry of config) {
                    if (entry && typeof entry === 'object' && entry.target === target) {
                        if (Array.isArray(entry.content)) {
                            return entry.content;
                        }

                        if (typeof entry.content === 'string') {
                            return [entry.content];
                        }
                    }
                }

                if (target === 0) {
                    const strings = config.filter((entry) => typeof entry === 'string');

                    if (strings.length > 0) {
                        return strings;
                    }

                    const objectsWithoutTarget = config.filter((entry) => entry && typeof entry === 'object' && entry.target === undefined);

                    if (objectsWithoutTarget.length > 0) {
                        const content = [];

                        objectsWithoutTarget.forEach((entry) => {
                            if (Array.isArray(entry.content)) {
                                content.push(...entry.content);
                            } else if (typeof entry.content === 'string') {
                                content.push(entry.content);
                            }
                        });

                        return content;
                    }
                }

                return null;
            }

            if (config && typeof config === 'object') {
                if (config.target === target || (config.target === undefined && target === 0)) {
                    if (Array.isArray(config.content)) {
                        return config.content;
                    }

                    if (typeof config.content === 'string') {
                        return [config.content];
                    }
                }
            }

            return null;
        };

        if (columnDef && columnDef.columnControl !== undefined) {
            const perColumn = resolveTarget(columnDef.columnControl);

            if (perColumn !== null) {
                return perColumn;
            }
        }

        return resolveTarget(initObj.columnControl) || [];
    };

    /**
     * Apply the duplicate filter policy to the given initialization object and filter definition, determining which columns are owned by the filter dropdown and which are owned by column control.
     *
     * @param initObj
     * @param filterDef
     * @param columnCount
     * @returns {*}
     */
    const applyDuplicateFilterPolicy = (initObj, filterDef, columnCount) => {
        if (initObj._filterDropDownConflictNormalized) {
            return filterDef;
        }

        if (!hasColumnControlConfig(initObj)) {
            filterDef._ownedByFilterDropdown = [];
            filterDef._ownedByColumnControl = [];

            return filterDef;
        }

        const ownedByFilterDropdown = [];
        const ownedByColumnControl = [];

        for (const idx of filterDef.columnsIdxList) {
            const columnPolicy = filterDef.columns[idx].duplicateFilter || filterDef.duplicateFilter;

            if (columnPolicy === 'columnControl') {
                ownedByColumnControl.push(idx);
            } else if (columnPolicy === 'allow') {
                if (!Array.isArray(initObj._filterDropDownAllowWarnings)) {
                    initObj._filterDropDownAllowWarnings = [];
                }

                if (!initObj._filterDropDownAllowWarnings.includes(idx)) {
                    initObj._filterDropDownAllowWarnings.push(idx);

                    if (initObj.serverSide === true) {
                        const doubleDefinitionIssue = `Server-side DataTable processing is enabled and DataTables FilterDropDown and ColumnControl both define a filter for column ${idx + 1};`;
                        const duplicateFilterIssue = `duplicateFilter is set to 'allow' for column ${idx + 1}. This will not work with server-side processing.`;
                        const solutionSuggestion = 'Please set the duplicateFilter property to \'filterDropDown\' or \'columnControl\' for this column.';
                        const serverSideWarning = `${doubleDefinitionIssue} ${duplicateFilterIssue} ${solutionSuggestion}`;

                        console.warn(serverSideWarning);
                    } else {
                        const doubleDefinitionIssue = `DataTables FilterDropDown and ColumnControl both define a filter for column ${idx + 1};`;
                        const duplicateFilterIssue = 'duplicateFilter is set to \'allow\' for this column. This might lead to unexpected behavior.';
                        const solutionSuggestion = 'Please set the duplicateFilter property to \'filterDropDown\' or \'columnControl\' for this column.';
                        const clientSideWarning = `${doubleDefinitionIssue} ${duplicateFilterIssue} ${solutionSuggestion}`;

                        console.warn(clientSideWarning);
                    }
                }
            } else {
                ownedByFilterDropdown.push(idx);
            }
        }

        filterDef._ownedByFilterDropdown = ownedByFilterDropdown;
        filterDef._ownedByColumnControl = ownedByColumnControl;

        if (ownedByColumnControl.length > 0) {
            filterDef.columnsIdxList = filterDef.columnsIdxList.filter((idx) => !ownedByColumnControl.includes(idx));

            if (initObj.filterDropDown && Array.isArray(initObj.filterDropDown.columns)) {
                initObj.filterDropDown.columns = initObj.filterDropDown.columns.filter((column) => {
                    return !column || typeof column.idx !== 'number' || !ownedByColumnControl.includes(column.idx);
                });
            }
        }

        if (ownedByFilterDropdown.length > 0 && Object.prototype.hasOwnProperty.call(initObj, 'columnControl')) {
            if (expandGlobalColumnControl(initObj, columnCount)) {
                initObj._filterDropDownNeedsReinit = true;
            }
        }

        initObj.columnDefs = Array.isArray(initObj.columnDefs) ? initObj.columnDefs : [];

        for (const idx of ownedByFilterDropdown) {
            let columnDef = initObj.columnDefs.find((entry) => {
                if (!entry || typeof entry !== 'object') {
                    return false;
                }

                if (Array.isArray(entry.targets)) {
                    return entry.targets.includes(idx);
                }

                return entry.targets === idx;
            });

            if (!columnDef) {
                /* istanbul ignore next */
                columnDef = {targets: [idx]};

                /* istanbul ignore next */
                initObj.columnDefs.push(columnDef);
            }

            const target0 = normalizeColumnControlConfig(columnDef.columnControl).find((entry) => entry.target === 0);
            const rewrittenConfig = [
                {
                    target: 0,
                    content: target0 ? target0.content : getColumnControlTargetContent(initObj, idx, 0)
                },
                {
                    target: 1,
                    content: []
                }
            ];

            if (JSON.stringify(normalizeColumnControlConfig(columnDef.columnControl)) !== JSON.stringify(rewrittenConfig)) {
                initObj._filterDropDownNeedsReinit = true;
            }

            columnDef.columnControl = rewrittenConfig;
        }

        initObj._filterDropDownConflictNormalized = true;

        return filterDef;
    };

    /**
     * Add option d to the given select object
     *
     * @param select
     * @param d
     */
    const addOption = (select, d) => {
        if (d !== '') {
            select.append(`<option value="${d}">${d}</option>`);
        }
    };

    /**
     * Initialize the select element for given column and apply event to react to changes
     *
     * @param id
     * @param column
     * @returns {*|jQuery|HTMLElement}
     */
    const initSelectForColumn = (id, column) => {
        const select = $(`#${id}_filterSelect${column.index()}`);

        $(select).change(() => {
            const val = dtCompat.escapeRegex($(select).val());

            column.search(val ? `^${val}$` : '', true, false).draw();
        });

        return select;
    };

    /**
     * Reinitialize the DataTable if it has been expanded due to a conflict with ColumnControl, ensuring that the filter dropdown is correctly applied.
     *
     * @param api
     * @param initObj
     * @returns {boolean}
     */
    const reinitializeExpandedDataTable = (api, initObj) => {
        if (!initObj || !initObj._filterDropDownNeedsReinit) {
            return false;
        }

        if (initObj._filterDropDownReinitialized) {
            return false;
        }

        initObj._filterDropDownReinitialized = true;
        initObj._filterDropDownConflictNormalized = false;

        const tableNode = api && api.table ? api.table().node() : null;

        if (!tableNode) {
            return false;
        }

        setTimeout(() => {
            try {
                if (tableNode && tableNode.id) {
                    document.querySelectorAll('[id$="_filterWrapper"]').forEach((wrapper) => {
                        if (wrapper.id === `${tableNode.id}_filterWrapper` && typeof wrapper.remove === 'function') {
                            wrapper.remove();
                        }
                    });
                }

                if (api.destroy && typeof api.destroy === 'function') {
                    api.destroy(false);
                }

                /* istanbul ignore next */
                if (typeof DataTable === 'function') {
                    const reinitialized = new DataTable(tableNode, initObj);
                    void reinitialized;
                } else if (typeof window !== 'undefined' && typeof window.DataTable === 'function') {
                    const reinitialized = new window.DataTable(tableNode, initObj);
                    void reinitialized;
                }
            } catch (error) {
                console.warn('Could not reinitialize DataTable after ColumnControl conflict resolution.', error);
            }
        }, 0);

        return true;
    };

    // Conflict handling is applied in preInit before ColumnControl creates controls.
    // Add filterDropDown container div, draw select elements with default options.
    // Use preInit so that elements are created and correctly shown before data is loaded
    $(document).on('preInit.dt', (e, settings) => {
        if (e.namespace !== 'dt') {
            return;
        }

        // Get the api object for the current dt table (cached)
        const api = _apiFromSettingsCached(settings);

        if (!api) {
            return;
        }

        // Get the id of the current table
        const id = api.table().node().id;

        // Get the initialization object for the current table to retrieve custom settings
        const initObj = api.init();

        // Only proceed if the filter has been defined in the current table,
        // otherwise don't do anything.
        if (!('filterDropDown' in initObj)) {
            return;
        }

        // Get the current filter definition from the init array
        const filterDef = parseInitArray(initObj.filterDropDown);

        // only proceed if there are any columns defined
        if (filterDef.columns.length === 0) {
            return;
        }

        applyDuplicateFilterPolicy(
            initObj,
            filterDef,
            typeof api.columns === 'function' && typeof api.columns().count === 'function' ? api.columns().count() : undefined
        );

        /* istanbul ignore next */
        if (reinitializeExpandedDataTable(api, initObj)) {
            return;
        }

        /* istanbul ignore next */
        if (filterDef.columnsIdxList.length === 0) {
            return;
        }

        // Get container div for the current data table to add new elements to
        const container = api.table().container();

        // Add filter elements to DOM
        const filterWrapperId = `${id}_filterWrapper`;

        // Set CSS classes for the filter wrapper div
        let filterWrapperCssClasses = filterWrapperId;

        if (filterDef.bootstrap) {
            // Bootstrap 5 CSS classes for the filter wrapper div
            filterWrapperCssClasses = `${filterWrapperId} align-items-center d-flex flex-wrap gap-3 mb-3`;

            // Override for a potentially different Bootstrap version in the future
            // if (filterDef.bootstrapVersion === 5) {
            //     filterWrapperCssClasses = `${filterWrapperId} align-items-center d-flex flex-wrap gap-3 mb-3`;
            // }
        }

        $(container).prepend(`<div class="row justify-content-between"><p class="mb-1 fw-bold">${filterDef.labelFilter}:</p><div id="${filterWrapperId}" class="${filterWrapperCssClasses}"></div></div>`);

        api.columns(filterDef.columnsIdxList).indexes().each((idx) => {
            const column = api.column(idx);
            const colIndex = column.index();

            // Set title of current column
            const columnHeader = $(column.header()).find('.dt-column-title').html() || $(column.header()).html();
            let colName = filterDef.columns[colIndex].title !== null ? filterDef.columns[colIndex].title : columnHeader;

            if (colName === '') {
                colName = `column ${colIndex + 1}`;
            }

            // Adding the select element for current column to container
            const selectId = `${id}_filterSelect${colIndex}`;
            const selectClass = `${id}_filterSelect`;

            // Adding additional CSS classes to the select element if defined in the column definition
            const additionalFilterClasses = filterDef.columns[colIndex].cssClasses ? ` ${filterDef.columns[colIndex].cssClasses}` : '';
            const filterClasses = `col-filter${additionalFilterClasses}`;

            // Set markup for select element with label, the label is needed to make
            // clear which column is filtered and also to make the filter accessible
            // for screen readers, the select element will be initialized with default
            // option and options will be added after filtering the table
            let labelMarkup = `<label for="${selectId}">${colName}</label>`;
            let selectMarkup = `<select id="${selectId}" class="${selectClass}"></select>`;
            let selectWrapperMarkup = `<div class="${filterClasses}">${labelMarkup}${selectMarkup}</div>`;

            if (filterDef.bootstrap) {
                // Bootstrap 5 markup for select element with label
                labelMarkup = `<label for="${selectId}" class="form-label">${colName}</label>`;
                selectMarkup = `<select id="${selectId}" class="form-select form-select-sm w-auto ${selectClass}"></select>`;
                selectWrapperMarkup = `<div class="col-auto ${filterClasses}">${labelMarkup}${selectMarkup}</div>`;

                // Override for a potentially different Bootstrap version in the future
                // if (filterDef.bootstrapVersion === 5) {
                //     labelMarkup = `<label for="${selectId}" class="form-label">${colName}</label>`;
                //     selectMarkup = `<select id="${selectId}" class="form-select form-select-sm w-auto ${selectClass}"></select>`;
                //     selectWrapperMarkup = `<div class="col-auto ${filterClasses}">${labelMarkup}${selectMarkup}</div>`;
                // }
            }

            $(`#${filterWrapperId}`).append(selectWrapperMarkup);

            // Initializing select for current column and applying event to react to changes
            const select = $(`#${selectId}`).empty().append(`<option value="">${filterDef.columns[colIndex].labelDropdownAll}</option>`);

            // Apply max-width CSS if defined in the column definition
            if (filterDef.columns[colIndex].maxWidth !== null) {
                select.css('max-width', filterDef.columns[colIndex].maxWidth);
            }
        });
    });

    // Filter table and add available options to dropDowns
    $(document).on('init.dt', (e, settings) => {
        if (e.namespace !== 'dt') {
            return;
        }

        const api = _apiFromSettingsCached(settings);

        if (!api) {
            return;
        }

        const id = api.table().node().id;
        const initObj = api.init();

        if (!('filterDropDown' in initObj)) {
            return;
        }

        const filterDef = parseInitArray(initObj.filterDropDown);

        /* istanbul ignore next */
        if (filterDef.columns.length === 0) {
            return;
        }

        applyDuplicateFilterPolicy(
            initObj,
            filterDef,
            typeof api.columns === 'function' && typeof api.columns().count === 'function' ? api.columns().count() : undefined
        );

        if (filterDef.columnsIdxList.length === 0) {
            return;
        }

        if (filterDef.ajax === null) {
            api.columns(filterDef.columnsIdxList).indexes().each((idx) => {
                const column = api.column(idx);
                const select = initSelectForColumn(id, column);

                column.data().unique().sort().each((d) => addOption(select, d));

                setSelectFromColumnSearch(select, column);
            });
        } else {
            const columnsQuery = `columns=${encodeURIComponent(api.columns(filterDef.columnsIdxList).dataSrc().join())}`;

            $.getJSON(`${filterDef.ajax}?${columnsQuery}`, (columnsOptions) => {
                api.columns(filterDef.columnsIdxList).indexes().each((idx) => {
                    const column = api.column(idx);
                    const select = initSelectForColumn(id, column);
                    const columnName = column.dataSrc();

                    if (columnName in columnsOptions) {
                        columnsOptions[columnName].forEach((d) => addOption(select, d));
                        setSelectFromColumnSearch(select, column);
                    } else {
                        console.warn(`Missing column '${columnName}' in ajax response.`);
                    }
                });
            });
        }
    });

    // Sync selects after state is loaded (extra robustness)
    $(document).on('stateLoaded.dt', (e, settings, data) => {
        void data;

        if (e.namespace !== 'dt') {
            return;
        }

        const api = _apiFromSettingsCached(settings);

        if (!api) {
            return;
        }

        const initObj = api.init();

        if (!('filterDropDown' in initObj)) {
            return;
        }

        const filterDef = parseInitArray(initObj.filterDropDown);

        applyDuplicateFilterPolicy(
            initObj,
            filterDef,
            typeof api.columns === 'function' && typeof api.columns().count === 'function' ? api.columns().count() : undefined
        );

        api.columns(filterDef.columnsIdxList).indexes().each((idx) => {
            const column = api.column(idx);
            const select = $(`#${api.table().node().id}_filterSelect${column.index()}`);

            setSelectFromColumnSearch(select, column);
        });
    });

    // Attach a convenience method/namespace to DataTable global (if present)
    if (typeof DataTable !== 'undefined') {
        DataTable.filterDropDown = DataTable.filterDropDown || {};
        DataTable.filterDropDown.version = version;
        DataTable.filterDropDown.register = () => {
            // No-op: the plugin registers itself via DataTables events when included
            return true;
        };
    }

    // Expose a minimal API for module consumers
    const _api = {
        version: version,
        register: () => {
            return true;
        }
    };

    // <!-- START TEST ONLY -->

    // Test-only: expose internals when running under NODE_ENV=test so unit
    // tests can exercise internal helpers without modifying production code.
    // istanbul ignore next
    try {
        if (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'test') { // eslint-disable-line no-undef
            _api._test = {
                parseInitArray,
                dtCompat,
                _apiFromSettingsCached,
                setSelectFromColumnSearch,
                initSelectForColumn,
                addOption,
                applyDuplicateFilterPolicy,
                reinitializeExpandedDataTable,
                resolveJQuery,
                $,
                normalizeColumnControlConfig,
                mergeColumnControlConfigs,
                columnTargetsIndex,
                expandGlobalColumnControl,
                getColumnControlTargetContent,
                isColumnControlFilter,
                hasColumnControlConfig,
                _defaults
            };
        }
    } catch (e) { // eslint-disable-line no-unused-vars
        // swallow any error - this is only for tests and must not impact runtime
    }
    // <!-- END TEST ONLY -->
    return _api;
});
