# Change Log

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog] and this project adheres to [Semantic Versioning].

<!--
GitHub MD Syntax:
https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax

Highlighting:
https://docs.github.com/assets/cb-41128/mw-1440/images/help/writing/alerts-rendered.webp

> [!NOTE]
>
> Highlights information that users should take into account, even when skimming.

> [!TIP]
>
> Optional information to help a user be more successful.

> [!IMPORTANT]
>
> Crucial information necessary for users to succeed.

> [!WARNING]
>
> Urgent info that needs immediate user attention to avoid problems.

> [!CAUTION]
>
> Advised about risks or negative outcomes of certain actions.
-->

## [In Development] - Unreleased

<!--
Section Order:

### Added
### Fixed
### Changed
### Deprecated
### Removed
### Security
### Miscellaneous
-->

<!-- Your changes go here -->

## [0.0.7] - 2026-12-13

### Added

- Load guard to prevent the extension from being loaded multiple times
- `columnControl` conflict resolution, see
  [README](https://github.com/ppfeufer/datatables-filterdropdown/blob/master/README.md#columncontrol-conflicts)
  for details
- A warning to the browser console when server-side rendering is active and
  FilterDropDown and ColumnControl define a filter for the same column with
  `duplicateFilter: 'allow'`, as this will not work with server-side processing, and
  the warning will suggest to set the `duplicateFilter` property to `'filterDropDown'`
  or `'columnControl'` for this column

### Miscellaneous

- Some minor code improvements

## [0.0.6] - 2026-09-24

### Fixed

- `maxWidth` option was not working as expected, now it is properly limiting the
  width of the dropdowns when set to a value

## [0.0.5] - 2026-09-23

### Added

- Additional CSS classes option to allow for more customization of the dropdowns
- Build script to generate the distribution files
- Jest test suite

### Fixed

- `bootstrap` option was not working as expected, now it is properly disabling the
  Bootstrap styling when set to `false`

## [0.0.4] - 2026-09-15

### Added

- `bootstrap` option to disable the Bootstrap styling and use the default DataTables
  styling instead, when set to `false` (Default: `true`)
- DataTables API instance cache to prevent multiple calls to the same method

## [0.0.3] - 2026-09-10

### Changed

- Provide defaults as function instead of an object. This seems a bit more elegant and
  allows us to play more dynamically with the defaults if needed in the future.
- Make it a proper DataTables Extension

## [0.0.2] - 2026-08-31

### Added

- Defaults array

### Changed

- Converted the last legacy function to a modern arrow function

## [0.0.1] - 2026-08-31

### Changed

- Modernized Bootstrap Only version

<!-- Links to be updated upon release -->

[0.0.1]: https://github.com/ppfeufer/datatables-filterdropdown/commits/v0.0.1 "v0.0.1"
[0.0.2]: https://github.com/ppfeufer/datatables-filterdropdown/compare/v0.0.1...v0.0.2 "v0.0.2"
[0.0.3]: https://github.com/ppfeufer/datatables-filterdropdown/compare/v0.0.2...v0.0.3 "v0.0.3"
[0.0.4]: https://github.com/ppfeufer/datatables-filterdropdown/compare/v0.0.3...v0.0.4 "v0.0.4"
[0.0.5]: https://github.com/ppfeufer/datatables-filterdropdown/compare/v0.0.4...v0.0.5 "v0.0.5"
[0.0.6]: https://github.com/ppfeufer/datatables-filterdropdown/compare/v0.0.5...v0.0.6 "v0.0.6"
[0.0.7]: https://github.com/ppfeufer/datatables-filterdropdown/compare/v0.0.6...v0.0.7 "v0.0.7"
[in development]: https://github.com/ppfeufer/datatables-filterdropdown/compare/v0.0.7...HEAD "In Development"
[keep a changelog]: http://keepachangelog.com/ "Keep a Changelog"
[semantic versioning]: http://semver.org/ "Semantic Versioning"
