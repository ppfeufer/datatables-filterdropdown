/* global process */

'use strict';

import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, resolve} from 'node:path';

const projectRoot = resolve(process.cwd());
const testPagesRoot = resolve(projectRoot, 'src/test-pages');
const port = Number(process.env.PORT || 3000);

const employees = [
    ['Tiger Nixon', 'Edinburgh', 'System Architect'],
    ['Garrett Winters', 'Tokyo', 'Accountant'],
    ['Airi Satou', 'Tokyo', 'Accountant'],
    ['Cedric Kelly', 'Edinburgh', 'Senior JavaScript Developer'],
    ['Brielle Williamson', 'New York', 'Integration Specialist'],
    ['Herrod Chandler', 'San Francisco', 'Sales Assistant'],
    ['Rhona Davidson', 'Tokyo', 'Integration Specialist'],
    ['Colleen Hurst', 'San Francisco', 'JavaScript Developer'],
    ['Sonya Frost', 'Edinburgh', 'Software Engineer'],
    ['Jena Gaines', 'London', 'Office Manager'],
    ['Quinn Flynn', 'Edinburgh', 'Support Lead'],
    ['Charde Marshall', 'San Francisco', 'Regional Director'],
    ['Haley Kennedy', 'London', 'Senior Marketing Designer'],
    ['Tatyana Fitzpatrick', 'London', 'Regional Director'],
    ['Michael Silva', 'London', 'Marketing Designer'],
    ['Paul Byrd', 'New York', 'Chief Financial Officer (CFO)'],
    ['Gloria Little', 'New York', 'Systems Administrator'],
    ['Bradley Greer', 'London', 'Software Engineer'],
    ['Dai Rios', 'Edinburgh', 'Personnel Lead'],
    ['Jenette Caldwell', 'New York', 'Development Lead'],
    ['Yuri Berry', 'New York', 'Chief Marketing Officer (CMO)'],
    ['Caesar Vance', 'New York', 'Pre-Sales Support'],
    ['Doris Wilder', 'Sidney', 'Sales Assistant'],
    ['Angelica Ramos', 'London', 'Chief Executive Officer (CEO)'],
    ['Gavin Joyce', 'Edinburgh', 'Developer'],
    ['Jennifer Chang', 'Singapore', 'Regional Director'],
    ['Brenden Wagner', 'San Francisco', 'Software Engineer'],
    ['Fiona Green', 'San Francisco', 'Chief Operating Officer (COO)'],
    ['Shou Itou', 'Tokyo', 'Regional Marketing'],
    ['Michelle House', 'Sidney', 'Integration Specialist'],
    ['Suki Burks', 'London', 'Developer'],
    ['Prescott Bartlett', 'London', 'Technical Author'],
    ['Gavin Cortez', 'San Francisco', 'Team Leader'],
    ['Martena Mccray', 'Edinburgh', 'Post-Sales support'],
    ['Unity Butler', 'San Francisco', 'Marketing Designer'],
    ['Howard Hatfield', 'San Francisco', 'Office Manager'],
    ['Hope Fuentes', 'San Francisco', 'Secretary'],
    ['Vivian Harrell', 'San Francisco', 'Financial Controller'],
    ['Timothy Mooney', 'London', 'Office Manager'],
    ['Jackson Bradshaw', 'New York', 'Director'],
    ['Olivia Liang', 'Singapore', 'Support Engineer'],
    ['Bruno Nash', 'London', 'Software Engineer'],
    ['Sakura Yamamoto', 'Tokyo', 'Support Engineer'],
    ['Thor Walton', 'New York', 'Developer'],
    ['Finn Camacho', 'San Francisco', 'Support Engineer'],
    ['Serge Baldwin', 'Singapore', 'Data Coordinator'],
    ['Zenaida Frank', 'New York', 'Software Engineer'],
    ['Zorita Serrano', 'San Francisco', 'Software Engineer'],
    ['Jennifer Acosta', 'Edinburgh', 'Junior JavaScript Developer'],
    ['Cara Stevens', 'New York', 'Sales Assistant'],
    ['Hermione Butler', 'London', 'Regional Director'],
    ['Lael Greer', 'London', 'Systems Administrator'],
    ['Jonas Alexander', 'San Francisco', 'Developer'],
    ['Shad Decker', 'Edinburgh', 'Regional Director'],
    ['Michael Bruce', 'Singapore', 'JavaScript Developer'],
    ['Donna Snider', 'New York', 'Customer Support']
].map(([name, office, position], index) => ({
    DT_RowId: `row_${index + 1}`, // jshint ignore:line
    name,
    office,
    position
}));

const fields = ['name', 'office', 'position'];

function json (response, status, value) {
    response.writeHead(status, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store'
    });
    response.end(JSON.stringify(value));
}

function queryObject (requestUrl) {
    return Object.fromEntries(new URL(requestUrl, 'http://localhost').searchParams.entries());
}

function employeeData (query) {
    const draw = Number(query.draw || 0);
    const start = Number(query.start || 0);
    const length = Number(query.length || 10);
    const globalSearch = String(query['search[value]'] || '').toLowerCase();

    let rows = employees.filter((employee) => {
        const matchesGlobal = !globalSearch || fields.some((field) => String(employee[field]).toLowerCase().includes(globalSearch));

        const matchesColumns = fields.every((field, index) => {
            const standardValue = query[`columns[${index}][search][value]`];
            const columnControlValue = query[`columns[${index}][columnControl][search][value]`];
            const columnControlLogic = query[`columns[${index}][columnControl][search][logic]`];
            const value = columnControlValue !== undefined ? columnControlValue : standardValue;

            if (!value) {
                return true;
            }

            if (
                query[`columns[${index}][search][regex]`] === 'true'
                && columnControlValue === undefined // jshint ignore:line
            ) {
                const regexValue = String(value).replace(/^\^/, '').replace(/\$$/, '').replace(/\\(.)/g, '$1');

                return String(employee[field]).toLowerCase() === regexValue.toLowerCase();
            }

            if (columnControlValue !== undefined) {
                const employeeValue = String(employee[field]).toLowerCase();
                const searchValue = String(value).toLowerCase();

                if (columnControlLogic === 'starts') {
                    return employeeValue.startsWith(searchValue);
                }
                if (columnControlLogic === 'ends') {
                    return employeeValue.endsWith(searchValue);
                }
                if (columnControlLogic === 'equals') {
                    return employeeValue === searchValue;
                }

                return employeeValue.includes(searchValue);
            }

            return String(employee[field]).toLowerCase().includes(String(value).toLowerCase());
        });

        return matchesGlobal && matchesColumns;
    });

    const orderIndex = Number(query['order[0][column]'] ?? 0);
    const orderField = fields[orderIndex] || fields[0];
    const direction = query['order[0][dir]'] === 'desc' ? -1 : 1;
    rows.sort((left, right) => direction * String(left[orderField]).localeCompare(String(right[orderField])));

    const recordsFiltered = rows.length;

    if (length !== -1) {
        rows = rows.slice(start, start + length);
    }

    return {
        draw,
        recordsTotal: employees.length,
        recordsFiltered,
        data: rows
    };
}

async function serveStatic (response, pathname) {
    let filePath;

    if (pathname === '/' || pathname === '/index.html') {
        filePath = resolve(testPagesRoot, 'example-column-control-conflict-resolution-server-side.html');
    } else if (pathname === '/src/datatables-filterdropdown.js') {
        filePath = resolve(projectRoot, 'src/datatables-filterdropdown.js');
    } else if (pathname.startsWith('/src/test-pages/')) {
        filePath = resolve(projectRoot, pathname.slice(1));
    } else {
        filePath = resolve(projectRoot, pathname.slice(1));
    }

    try {
        const content = await readFile(filePath);
        const contentTypes = {
            '.html': 'text/html; charset=utf-8',
            '.js': 'text/javascript; charset=utf-8',
            '.css': 'text/css; charset=utf-8'
        };

        response.writeHead(200, {
            'Content-Type': contentTypes[extname(filePath)] || 'application/octet-stream',
            'Cache-Control': 'no-store'
        });
        response.end(content);
    } catch {
        response.writeHead(404);
        response.end('Not found');
    }
}

const serverSideTestPage = http.createServer(async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host}`);

    if (url.pathname.startsWith('/test-employees/')) {
        json(response, 200, employeeData(queryObject(request.url)));
        return;
    }

    if (url.pathname === '/test-filter-options') {
        const query = queryObject(request.url);
        const columns = String(query.columns || '').split(',').filter(Boolean);
        const options = {};

        for (const column of columns) {
            const field = fields.includes(column) ? column : fields[Number(column)];
            if (field) {
                options[column] = [...new Set(employees.map((employee) => employee[field]))]
                    .sort((left, right) => left.localeCompare(right));
            }
        }

        json(response, 200, options);
        return;
    }

    await serveStatic(response, url.pathname);
});

serverSideTestPage.listen(port, '0.0.0.0', () => {
    console.log(`Server-side conflict test: http://localhost:${port}`);
});
