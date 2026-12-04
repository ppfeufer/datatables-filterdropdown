/* global describe, expect, test */

'use strict';

const {loadInternals} = require('./helpers/test-helpers');

const buildFilterClasses = (parsed, colIndex = 0) => {
    const additionalFilterClasses = parsed.columns[colIndex].cssClasses ? ` ${parsed.columns[colIndex].cssClasses}` : '';
    return `col-filter${additionalFilterClasses}`;
};

describe('Test cssClasses on the select element', () => {
    test('adds the configured custom class to the filter class list', () => {
        const internals = loadInternals();
        const parsed = internals.parseInitArray({columns: [{idx: 0, cssClasses: 'my-custom-class'}]});

        expect(buildFilterClasses(parsed)).toBe('col-filter my-custom-class');
    });

    test('uses only the default filter class when cssClasses is omitted', () => {
        const internals = loadInternals();
        const parsed = internals.parseInitArray({columns: [{idx: 0}]});

        expect(buildFilterClasses(parsed)).toBe('col-filter');
    });

    test('uses only the default filter class when cssClasses is an empty string', () => {
        const internals = loadInternals();
        const parsed = internals.parseInitArray({columns: [{idx: 0, cssClasses: ''}]});

        expect(buildFilterClasses(parsed)).toBe('col-filter');
    });

    test('uses only the default filter class when cssClasses is not a string', () => {
        const internals = loadInternals();
        const parsed = internals.parseInitArray({columns: [{idx: 0, cssClasses: {bad: 'value'}}]});

        expect(buildFilterClasses(parsed)).toBe('col-filter');
    });
});
