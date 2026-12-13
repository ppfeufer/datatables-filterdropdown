# DataTables Bootstrap Filter Dropdown

DataTables Bootstrap Filter Dropdown is a plugin for [DataTables](https://datatables.net/) that adds a dropdown element for selected columns to a DataTable, allowing the user to filter the table to only show rows containing a certain value.

![Version](https://img.shields.io/github/v/release/ppfeufer/datatables-filterdropdown?label=Version "Version")
![Supported jQuery Versions](https://img.shields.io/badge/jQuery-3_%7C_4-blue "Supported jQuery Versions")
![Supported DataTables Versions](https://img.shields.io/badge/DataTables-1_%7C_2_%7C_3-blue "Supported DataTables Versions")
![Supported Bootstrap Versions](https://img.shields.io/badge/Bootstrap-5-blue "Supported Bootstrap Versions")
[![codecov](https://codecov.io/gh/ppfeufer/datatables-filterdropdown/branch/master/graph/badge.svg?token=GNE88NUAKK)](https://codecov.io/gh/ppfeufer/datatables-filterdropdown)

______________________________________________________________________

<!-- mdformat-toc start --slug=github --maxlevel=6 --minlevel=2 -->

- [Description](#description)
  - [Key Features](#key-features)
  - [Screenshot](#screenshot)
- [Usage](#usage)
- [Example](#example)
- [Special Features](#special-features)
  - [Server-Side Processing](#server-side-processing)
    - [Request](#request)
      - [Example](#example-1)
    - [Response](#response)
      - [Examples](#examples)
    - [Error Handling](#error-handling)
- [Configuration Options](#configuration-options)
- [ColumnControl Conflicts](#columncontrol-conflicts)
  - [Ownership Policies](#ownership-policies)
  - [Table-Level Configuration](#table-level-configuration)
  - [Per-Column Overrides](#per-column-overrides)
  - [Global ColumnControl Configuration](#global-columncontrol-configuration)
  - [Reinitialization](#reinitialization)
- [Supported Library Versions](#supported-library-versions)
- [Frequently Asked Questions](#frequently-asked-questions)
  - [I have a column with HTML-styled data, and the option list of its dropdown still contains parts of the HTML. How do I filter by the plain value only?](#i-have-a-column-with-html-styled-data-and-the-option-list-of-its-dropdown-still-contains-parts-of-the-html-how-do-i-filter-by-the-plain-value-only)
- [Changelog](#changelog)
  - [0.0.7 - 2026-12-13](#007---2026-12-13)
    - [Added](#added)
    - [Miscellaneous](#miscellaneous)

<!-- mdformat-toc end -->

______________________________________________________________________

## Description<a name="description"></a>

Adds a dropdown element for selected columns to a DataTable, allowing the user to
filter the table to only show rows containing a certain value. e.g. in a list of
employees to only show the ones that have an office in a certain city.

The filter element extracts all unique values from a column and adds them sorted and
stripped as options.

### Key Features<a name="key-features"></a>

- Uses column header as default title, can be overridden with custom title
- Supports Bootstrap 5 styling
- Supports server-side processing

### Screenshot<a name="screenshot"></a>

Dropdown Filter in action:

![datatables-filterdropdown Example](examples/images/datatables-filterdropdown-example.jpg "datatables-filterdropdown Example")

## Usage<a name="usage"></a>

- Download the latest release from [GitHub](https://github.com/ppfeufer/datatables-filterdropdown/releases/latest)
- Include`datatables-filterdropdown.min.js` into your HTML file, after the DataTables JS
- Add a filterDropDown section in the DataTables initialization object

## Example<a name="example"></a>

```html
<script src="datatables-filterdropdown.min.js"></script>

<script>
    $(document).ready(() => {
        new DataTable($('#example'), {
            // …
            filterDropDown: {
                labelFilter: 'Filter this table', // Optional, default is "Filter by"
                // 3rd column (index 2) and 4th column (index 3) will get a filter element
                columns: [
                    {
                        idx: 2, // Index of the column to filter by, starting at 0 for the first column
                        labelDropdownAll: 'All Offices', // Option to override the default "All"
                        title: 'Office' // This will be the title of the select element. If not provided, the header text of the respective column will be used
                    },
                    // This has all the possible options to showcase them.
                    {
                        idx: 3, // Index of the column to filter by, starting at 0 for the first column
                        cssClasses: 'custom-class', // Optional, default is null. The CSS classes will be added to the wrapper div of the select element
                        labelDropdownAll: 'All Positions', // Option to override the default "All"
                        title: 'Position', // This will be the title of the select element. If not provided, the header text of the respective column will be used
                        maxWidth: '5em' // Optional, default is null. CSS value to assigned to max-width. Use "null" to turn off automatic max-width or specify a custom width, e.g. "5em"
                    }
                ]
            }
        })
    });
</script>
```

Also see folder `examples` for complete examples including both vanilla HTML and
Bootstrap.

## Special Features<a name="special-features"></a>

### Server-Side Processing<a name="server-side-processing"></a>

DataTables can use server-side processing, and `datatables-filterdropdown` also
supports it.

To use server-side processing, your app will need two things:

- An endpoint for `datatables-filterdropdown` that provides the necessary data,
  similar to the endpoint needed to power DataTables server-side processing feature.
- The endpoint for DataTables must support the feature of searching columns with
  regex (`columns[{num}][search][regex]`)

To enable server-side processing, just provide a URL to that endpoint in the `ajax`
property of the `filterDropDown` init array.

The endpoint for `datatables-filterdropdown` needs to implement the following:

#### Request<a name="request"></a>

The endpoint will receive a GET request with the following query parameter:

- `columns`: list of requested columns, either by name or index (depends on
  `columns` definition)

##### Example<a name="example-1"></a>

```plain
https://www.example.com/endpoint?columns=2,3,0
https://www.example.com/endpoint?columns=office,position,name
```

Column names will match the names defined in the DataTables init array under
`data` for each column.

#### Response<a name="response"></a>

The endpoint will need to respond with a JSON object that has the requested columns
as property keys, and the sorted list of options as its respective values.

Note that all data processing like selecting unique values and sorting is expected
to happen by the server.

##### Examples<a name="examples"></a>

```json
{
    "office": [
        "Edinburgh", "London", "New York", "San Francisco", "Sidney", "Tokyo"
    ],
    "position": [
        "Accountant", "Customer Support", "Data Coordinator", "Developer"
    ]
}
```

```json
{
    "2": [
        "Edinburgh", "London", "New York", "San Francisco", "Sidney", "Tokyo"
    ],
    "3": [
        "Accountant", "Customer Support", "Data Coordinator", "Developer"
    ]
}
```

#### Error Handling<a name="error-handling"></a>

In case columns are missing in the response, those will be reported with a warning
in the browser console.

## Configuration Options<a name="configuration-options"></a>

All configuration options must be set in the `filterDropDown` section of the initialization array for your respective DataTable.

| Option                     | Type   | Mandatory           | Default                                             | Description                                                                                                                                                                |
| -------------------------- | ------ | ------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| duplicateFilter            | string | No                  | `"filterDropDown"`                                  | Ownership policy for columns that also define a ColumnControl filter: `filterDropDown`, `columnControl`, or `allow`.                                                       |
| bootstrap                  | bool   | No                  | `true`                                              | Set to `false` if you don't use Bootstrap and don't want the Bootstrap related classed to be added.                                                                        |
| bootstrapVersion           | int    | No                  | `5`                                                 | Set the Bootstrap version for rendering. Currently only Bootstrap 5 is supported.                                                                                          |
| labelFilter                | string | No, but recommended | `"Filter by"`                                       | Text displayed at the beginning of the filter row. This option can be useful if the label should be shown in other languages.                                              |
| ajax                       | string | No                  | `null`                                              | URL to server endpoint for server-side processing. Enabled by providing a value.                                                                                           |
| columns                    | array  | Yes                 |                                                     | Array of definitions, one for each column that gets a filter element.                                                                                                      |
| columns[].duplicateFilter  | string | No                  | Inherits table policy                               | Per-column override for `filterDropDown.duplicateFilter`.                                                                                                                  |
| columns[].cssClasses       | string | No                  | `null`                                              | CSS classes to be added to the select elements wrapper div for the respective column.                                                                                      |
| columns[].idx              | number | Yes                 |                                                     | Index of selected column, starting at 0 for the first column. Same as indices used in DataTables config array.                                                             |
| columns[].labelDropdownAll | string | No, but recommended | `"All"`                                             | Text displayed for the "All" option in the dropdown.                                                                                                                       |
| columns[].maxWidth         | string | No                  | `null`                                              | CSS value to assigned to max-width. Use `"null"` to turn off automatic max-width or specify a custom width, e.g. `"5em"`.                                                  |
| columns[].title            | string | No                  | The header text of the column you want to filter by | Filter dropdown label for the respective column. This is useful if you want to filter by the contents of an invisible column that usually would not have any header label. |

## ColumnControl Conflicts<a name="columncontrol-conflicts"></a>

If a column is configured in both `filterDropDown.columns` and DataTables ColumnControl,
the plugin resolves the duplicate filter before ColumnControl creates its controls.
By default, FilterDropdown owns overlapping columns.

Because it makes no sense to have two different filter controls for the same column, a
conflict resolution policy can be set to determine, which control owns the column. The
other control will be removed for that column.

### Ownership Policies<a name="ownership-policies"></a>

Set `duplicateFilter` on `filterDropDown` to choose the table-level policy:

- `"filterDropDown"` (default): FilterDropdown owns overlapping columns. The
  ColumnControl search/filter control at target `1` is removed for those columns.
- `"columnControl"`: ColumnControl owns overlapping columns. The affected columns
  are removed from `filterDropDown.columns`, so FilterDropdown does not create
  dropdown controls for them.
- `"allow"`: Both controls remain active for overlapping columns. A warning is
  written to the browser console to indicate that duplicates are intentionally
  allowed.

### Table-Level Configuration<a name="table-level-configuration"></a>

Use this configuration when every overlapping column should follow the same policy:

```javascript
new DataTable('#example', {
    columnControl: [
        {
            target: 0,
            content: ['order']
        },
        {
            target: 1,
            content: ['search']
        }
    ],
    filterDropDown: {
        duplicateFilter: 'filterDropDown',
        columns: [
            {
                idx: 0
            },
            {
                idx: 1
            }
        ]
    }
});
```

In this example, columns `0` and `1` keep their target `0` ColumnControl content,
but their target `1` search controls are removed because FilterDropdown owns
those columns.

### Per-Column Overrides<a name="per-column-overrides"></a>

Use `columns[].duplicateFilter` to override the table-level policy for one column:

```javascript
new DataTable('#example', {
    columnControl: [
        {
            target: 0,
            content: ['order']
        },
        {
            target: 1,
            content: ['search']
        }
    ],
    filterDropDown: {
        duplicateFilter: 'filterDropDown',
        columns: [
            {
                idx: 0
            },
            {
                idx: 1,
                duplicateFilter: 'columnControl'
            },
            {
                idx: 2,
                duplicateFilter: 'allow'
            }
        ]
    }
});
```

The result is:

- Column `0`: FilterDropdown owns the overlap and target `1` is removed.
- Column `1`: ColumnControl owns the overlap and FilterDropdown is removed.
- Column `2`: Both controls remain enabled, and a duplicate-filter warning is logged.

A per-column value takes precedence over the table-level `duplicateFilter` value.

### Global ColumnControl Configuration<a name="global-columncontrol-configuration"></a>

ColumnControl's `target` values are positions in the ColumnControl UI, not DataTable
column indices. Target `0` is normally used for sorting controls and target `1` is
normally used for search/filter controls.

If `columnControl` is declared once at the top level of the DataTable configuration,
FilterDropdown expands that global configuration into `columnDefs` entries for every
DataTable column. Existing per-column `columnDefs[].columnControl` values are merged
with the global configuration, with the per-column value taking precedence for a
matching target.

For example, this global configuration:

```javascript
new DataTable('#example', {
    columnControl: [
        {
            target: 0,
            content: ['order']
        },
        {
            target: 1,
            content: ['search']
        }
    ],
    filterDropDown: {
        duplicateFilter: 'filterDropDown',
        columns: [
            {
                idx: 0
            },
            {
                idx: 1
            }
        ]
    }
});
```

is expanded into per-column configuration before conflict resolution. Owned columns
then receive target `1` with an empty `content` array instead of `['search']`:

```javascript
new DataTable('#example', {
    columnDefs: [
        {
            targets: [0],
            columnControl: [
                {
                    target: 0,
                    content: ['order']
                },
                {
                    target: 1,
                    content: []
                }
            ]
        },
        {
            targets: [1],
            columnControl: [
                {
                    target: 0,
                    content: ['order']
                },
                {
                    target: 1,
                    content: []
                }
            ]
        }
    ],
    filterDropDown: {
        duplicateFilter: 'filterDropDown',
        columns: [
            {
                idx: 0
            },
            {
                idx: 1
            }
        ]
    }
});
```

The global `columnControl` property is removed after expansion because the resulting
configuration has been moved to `columnDefs`.

### Reinitialization<a name="reinitialization"></a>

FilterDropdown reinitializes the DataTable only when the conflict resolution changes the
configuration, such as by moving a global ColumnControl configuration into
`columnDefs` or replacing target `1` content for FilterDropdown-owned columns.

No reinitialization is needed when:

- There is no overlapping FilterDropdown/ColumnControl configuration.
- A column is owned by ColumnControl and only removed from FilterDropdown.
- The policy is `allow`.
- The relevant configuration has already been rewritten.

## Supported Library Versions<a name="supported-library-versions"></a>

- jQuery: 3, 4
- DataTables: 1, 2, 3
- Bootstrap: 5

## Frequently Asked Questions<a name="frequently-asked-questions"></a>

### I have a column with HTML-styled data, and the option list of its dropdown still contains parts of the HTML. How do I filter by the plain value only?<a name="i-have-a-column-with-html-styled-data-and-the-option-list-of-its-dropdown-still-contains-parts-of-the-html-how-do-i-filter-by-the-plain-value-only"></a>

Add an invisible column containing only the plain values and filter by that column
instead. Use `columns[].title` to set the correct title for the dropdown element.

<!-- changelog:generated:start -->

## Changelog<a name="changelog"></a>

### [0.0.7](https://github.com/ppfeufer/datatables-filterdropdown/compare/v0.0.6...v0.0.7) - 2026-12-13<a name="007---2026-12-13"></a>

#### Added<a name="added"></a>

- Load guard to prevent the extension from being loaded multiple times
- `columnControl` conflict resolution, see
  [README](https://github.com/ppfeufer/datatables-filterdropdown/blob/master/README.md#columncontrol-conflicts)
  for details
- A warning to the browser console when server-side rendering is active and
  FilterDropDown and ColumnControl define a filter for the same column with
  `duplicateFilter: 'allow'`, as this will not work with server-side processing, and
  the warning will suggest to set the `duplicateFilter` property to `'filterDropDown'`
  or `'columnControl'` for this column

#### Miscellaneous<a name="miscellaneous"></a>

- Some minor code improvements

See the [full changelog](https://github.com/ppfeufer/datatables-filterdropdown/blob/master/CHANGELOG.md).

<!-- changelog:generated:end -->
