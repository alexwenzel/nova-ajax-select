import {describe, expect, it} from 'vitest'
import {
    buildEndpoint,
    findWatchedComponents,
    fillValue,
    initialValue,
    isDisabled,
    isEmpty,
    isWatchingComponent,
    notWatching,
    optionsFrom,
    parentValueFrom,
    shouldLoad,
    stateAfterError,
    stateAfterLoad,
    valueAfterLoad,
    valueAfterParentChange,
    watchAttribute,
} from '../../resources/js/ajax-select'

// These tests pin the behaviour of FormField.vue (alexwenzel/nova-components#61).
// Cases marked "current behaviour" look like bugs; they are kept as they are until a fix ticket changes them.
// "Empty" means null, undefined, '' and []; 0, '0' and false are real values (alexwenzel/nova-components#68).

const child = {endpoint: '/api/company/{company}/users', parent_attribute: 'company'}
const standalone = {endpoint: '/api/{resource-name}/{resource-id}/options'}

describe('watchAttribute()', () => {
    it.each([
        ['belongs-to-field', 'selectedResource'],
        ['select-field', 'value'],
        ['text-field', 'value'],
        ['ajax-select', 'value'],
    ])('watches %s via "%s"', (component, attribute) => {
        expect(watchAttribute({field: {component}})).toBe(attribute)
    })
})

describe('parentValueFrom()', () => {
    it.each([
        // [watched value, attribute, parent value]
        ['takes .value of a selected BelongsTo resource', {value: 7, display: 'Acme'}, 'selectedResource', 7],
        ['keeps a null BelongsTo selection', null, 'selectedResource', null],
        ['keeps an undefined BelongsTo selection', undefined, 'selectedResource', undefined],
        ['passes a plain value through', 'acme', 'value', 'acme'],
        ['passes a number through', 3, 'value', 3],
        ['passes 0 through', 0, 'value', 0],
        ['passes an empty string through', '', 'value', ''],
        ['passes null through', null, 'value', null],
        ['does not unwrap an object watched via "value"', {value: 7}, 'value', {value: 7}],
    ])('%s', (name, watched, attribute, expected) => {
        expect(parentValueFrom(watched, attribute)).toEqual(expected)
    })
})

describe('isWatchingComponent()', () => {
    it.each([
        ['the parent field', {field: {attribute: 'company'}}, 'company', true],
        ['another field', {field: {attribute: 'country'}}, 'company', false],
        ['a component without a field', {}, 'company', false],
        ['a field without attribute when there is no parent', {field: {}}, undefined, true],
        ['a numeric attribute (loose ==)', {field: {attribute: 1}}, '1', true],
    ])('%s', (name, component, parentAttribute, expected) => {
        expect(isWatchingComponent(component, parentAttribute)).toBe(expected)
    })
})

describe('notWatching()', () => {
    it.each([
        ['no parent_attribute', {}, true],
        ['parent_attribute null (loose == undefined)', {parent_attribute: null}, true],
        ['parent_attribute set', {parent_attribute: 'company'}, false],
        ['parent_attribute empty string', {parent_attribute: ''}, false],
    ])('%s', (name, field, expected) => {
        expect(notWatching(field)).toBe(expected)
    })
})

describe('isEmpty()', () => {
    it.each([
        ['null', null, true],
        ['undefined', undefined, true],
        ['""', '', true],
        ['[]', [], true],
        ['0', 0, false],
        ['"0"', '0', false],
        ['false', false, false],
        ['a non-empty array', [1], false],
        ['a string', 'acme', false],
        ['an object', {}, false],
    ])('%s -> %s', (name, value, expected) => {
        expect(isEmpty(value)).toBe(expected)
    })
})

describe('buildEndpoint()', () => {
    it.each([
        // [name, field, resourceName, resourceId, parentValue, expected]
        ['fills {resource-name} and {resource-id}', standalone, 'users', 5, null, '/api/users/5/options'],
        ['empties {resource-id} without an id (create form)', standalone, 'users', null, null, '/api/users//options'],
        ['empties {resource-id} for an undefined id', standalone, 'users', undefined, null, '/api/users//options'],
        ['fills {resource-id} for id 0', standalone, 'users', 0, null, '/api/users/0/options'],
        ['empties {resource-id} for an empty id', standalone, 'users', '', null, '/api/users//options'],
        ['keeps a string id', standalone, 'users', '5', null, '/api/users/5/options'],
        ['fills the parent placeholder', child, 'users', null, 3, '/api/company/3/users'],
        ['fills a string parent value', child, 'users', null, 'acme', '/api/company/acme/users'],
        ['fills parent value 0', child, 'users', null, 0, '/api/company/0/users'],
        ['fills parent value "0"', child, 'users', null, '0', '/api/company/0/users'],
        ['fills parent value false', child, 'users', null, false, '/api/company/false/users'],
        ['empties the parent placeholder for ""', child, 'users', null, '', '/api/company//users'],
        ['empties the parent placeholder for null', child, 'users', null, null, '/api/company//users'],
        ['empties the parent placeholder for undefined', child, 'users', null, undefined, '/api/company//users'],
        ['empties the parent placeholder for []', child, 'users', null, [], '/api/company//users'],
        ['leaves a placeholder that is not the parent attribute', {endpoint: '/api/{country}/users', parent_attribute: 'company'}, 'users', null, 3, '/api/{country}/users'],
        ['leaves a parent-like placeholder without a parent', {endpoint: '/api/{company}/users'}, 'users', null, 3, '/api/{company}/users'],
        ['leaves "{undefined}" without a parent', {endpoint: '/api/{undefined}'}, 'users', null, null, '/api/{undefined}'],
        ['leaves "{null}" for parent_attribute null', {endpoint: '/api/{null}', parent_attribute: null}, 'users', null, 3, '/api/{null}'],
        ['replaces every occurrence of the parent placeholder', {endpoint: '/{company}/{company}', parent_attribute: 'company'}, 'users', null, 3, '/3/3'],
        ['replaces every occurrence of {resource-name} and {resource-id}', {endpoint: '/{resource-name}/{resource-id}/{resource-name}/{resource-id}'}, 'orders', 9, null, '/orders/9/orders/9'],
        ['fills all three placeholders', {endpoint: '/{resource-name}/{resource-id}/{company}', parent_attribute: 'company'}, 'orders', 9, 3, '/orders/9/3'],
        ['empties {resource-name} for a missing resource name', standalone, undefined, 5, null, '/api//5/options'],
        ['empties {resource-name} for a null resource name', standalone, null, 5, null, '/api//5/options'],
        ['encodes the parent value', child, 'users', null, 'a b/c', '/api/company/a%20b%2Fc/users'],
        ['encodes ?, & and # in the parent value', child, 'users', null, 'x?y&z#1', '/api/company/x%3Fy%26z%231/users'],
        ['encodes a parent value that looks like a placeholder', child, 'users', null, '{resource-id}', '/api/company/%7Bresource-id%7D/users'],
        ['leaves an ordinary slug unchanged', child, 'users', null, 'new-york_1.2~x', '/api/company/new-york_1.2~x/users'],
        ['replaces regex-like parent placeholders literally', {endpoint: '/{a.b}/{a.b}', parent_attribute: 'a.b'}, 'users', null, 'x', '/x/x'],
    ])('%s', (name, field, resourceName, resourceId, parentValue, expected) => {
        expect(buildEndpoint(field, resourceName, resourceId, parentValue)).toBe(expected)
    })
})

describe('shouldLoad()', () => {
    it.each([
        // [name, field, parentValue, expected]
        ['loads without a parent field', standalone, null, true],
        ['loads without a parent field, whatever the parent value', standalone, '', true],
        ['loads with a parent value', child, 3, true],
        ['loads with a string parent value', child, 'acme', true],
        ['loads for parent value 0', child, 0, true],
        ['loads for parent value "0"', child, '0', true],
        ['does not load for ""', child, '', false],
        ['does not load for null', child, null, false],
        ['does not load for undefined', child, undefined, false],
        ['loads for false', child, false, true],
        ['loads for true', child, true, true],
        ['does not load for an empty array', child, [], false],
        ['loads for a non-empty array', child, [1], true],
        ['loads for parent_attribute null (treated as no parent)', {endpoint: '/x', parent_attribute: null}, null, true],
    ])('%s', (name, field, parentValue, expected) => {
        expect(shouldLoad(field, parentValue)).toBe(expected)
    })
})

describe('isDisabled()', () => {
    // Every combination of: loaded, parent field set, parent value empty or set, options empty or not.
    const cases = []
    for (const loaded of [false, true]) {
        for (const parentAttribute of [undefined, 'company']) {
            for (const parentValue of [null, undefined, '', [], 3, 0, false]) {
                for (const optionsCount of [0, 2]) {
                    // (loaded == false && (parentAttribute != undefined && isEmpty(parentValue))) || optionsCount == 0
                    const empty = parentValue === null || parentValue === undefined || parentValue === ''
                        || (Array.isArray(parentValue) && parentValue.length === 0)
                    const expected = optionsCount === 0
                        || (!loaded && parentAttribute !== undefined && empty)
                    cases.push([loaded, parentAttribute, parentValue, optionsCount, expected])
                }
            }
        }
    }

    it.each(cases)('loaded=%s parent=%s value=%s options=%s -> %s', (loaded, parentAttribute, parentValue, optionsCount, expected) => {
        expect(isDisabled({loaded, parentAttribute, parentValue, optionsCount})).toBe(expected)
    })

    it.each([
        // Named cases that pin the precedence (a && b) || c and the loose comparisons.
        ['is disabled with no options even after loading', {loaded: true, parentAttribute: undefined, parentValue: null, optionsCount: 0}, true],
        ['is enabled when options are present without a parent', {loaded: true, parentAttribute: undefined, parentValue: null, optionsCount: 2}, false],
        // (a && b) || c, not a && (b || c): options alone disable even when loaded is true
        ['disables on empty options regardless of loaded (precedence)', {loaded: true, parentAttribute: 'company', parentValue: 3, optionsCount: 0}, true],
        // not a && (b || c): before loading with a parent value and options, it is enabled
        ['is enabled before loading if a parent value and options exist', {loaded: false, parentAttribute: 'company', parentValue: 3, optionsCount: 2}, false],
        ['is disabled before loading while the parent value is null', {loaded: false, parentAttribute: 'company', parentValue: null, optionsCount: 2}, true],
        ['is enabled after loading even if the parent value is null', {loaded: true, parentAttribute: 'company', parentValue: null, optionsCount: 2}, false],
        ['is disabled before loading while the parent value is ""', {loaded: false, parentAttribute: 'company', parentValue: '', optionsCount: 2}, true],
        ['is disabled before loading while the parent value is []', {loaded: false, parentAttribute: 'company', parentValue: [], optionsCount: 2}, true],
        ['parent value 0 does not disable by itself', {loaded: false, parentAttribute: 'company', parentValue: 0, optionsCount: 2}, false],
        ['parent value false does not disable by itself', {loaded: false, parentAttribute: 'company', parentValue: false, optionsCount: 2}, false],
        ['parentAttribute null counts as no parent (loose != undefined)', {loaded: false, parentAttribute: null, parentValue: null, optionsCount: 2}, false],
        ['loaded 0 counts as not loaded (loose == false)', {loaded: 0, parentAttribute: 'company', parentValue: null, optionsCount: 2}, true],
        ['optionsCount "0" counts as empty (loose == 0)', {loaded: true, parentAttribute: undefined, parentValue: null, optionsCount: '0'}, true],
    ])('%s', (name, state, expected) => {
        expect(isDisabled(state)).toBe(expected)
    })
})

describe('valueAfterLoad()', () => {
    const options = [{value: 1, display: 'One'}, {value: 2, display: 'Two'}]

    it.each([
        ['keeps a value that is an option', options, 1, 1],
        ['keeps a string value that matches a number option (String())', options, '1', '1'],
        ['keeps a number value that matches a string option (String())', [{value: '1'}], 1, 1],
        ['keeps 0 when an option has value 0', [{value: 0}, {value: 1}], 0, 0],
        ['keeps "0" when an option has value 0', [{value: 0}], '0', '0'],
        ['keeps 0 when an option has value "0"', [{value: '0'}], 0, 0],
        ['keeps false when an option has value false', [{value: false}], false, false],
        ['drops 0 when no option has value 0', options, 0, null],
        // String comparison, not loose ==: 0 == '' and false == 0 are true, their strings differ.
        ['drops 0 when an option has value ""', [{value: ''}], 0, null],
        ['drops false when an option has value 0', [{value: 0}], false, null],
        ['drops 0 when an option has value false', [{value: false}], 0, null],
        ['drops a value that is not an option', options, 3, null],
        ['drops any value when there are no options', [], 1, null],
        ['drops "" (initial value) when no option matches', options, '', null],
        ['keeps null as null', options, null, null],
        ['drops "" when an option has value 0', [{value: 0}], '', null],
        ['drops "" when an option has value ""', [{value: ''}], '', null],
        ['drops [] when an option has value ""', [{value: ''}], [], null],
        ['keeps null when an option has no value', [{display: 'x'}], null, null],
        ['turns undefined into null when an option has value null', [{value: null}], undefined, null],
    ])('%s', (name, opts, value, expected) => {
        expect(valueAfterLoad(opts, value)).toBe(expected)
    })

    it('returns the same object for a matching value', () => {
        const value = {toString: () => '1'}
        expect(valueAfterLoad([{value: '1'}], value)).toBe(value)
    })

    // alexwenzel/nova-components#69: a response that is not an array counts as an empty list.
    it.each([
        ['an object', {data: [{value: 1}]}],
        ['null', null],
        ['undefined', undefined],
        ['a string', '1'],
        ['a number', 1],
    ])('drops the value if the response is %s', (name, response) => {
        expect(valueAfterLoad(response, 1)).toBe(null)
    })
})

// alexwenzel/nova-components#69: what the field shows after a request.
describe('optionsFrom()', () => {
    it.each([
        ['keeps an array', [{value: 1}], [{value: 1}]],
        ['keeps an empty array', [], []],
        ['turns an object into []', {data: [{value: 1}]}, []],
        ['turns null into []', null, []],
        ['turns undefined into []', undefined, []],
        ['turns a string into []', '<html>', []],
    ])('%s', (name, data, expected) => {
        expect(optionsFrom(data)).toEqual(expected)
    })
})

describe('stateAfterLoad()', () => {
    it.each([
        ['keeps a value that is an option', [{value: 1}, {value: 2}], 2, {options: [{value: 1}, {value: 2}], loaded: true, value: 2}],
        ['drops a value that is not an option', [{value: 1}], 3, {options: [{value: 1}], loaded: true, value: null}],
        ['shows "No Results" for an empty list', [], 1, {options: [], loaded: true, value: null}],
        ['treats a response that is not an array as an empty list', {error: 'x'}, 1, {options: [], loaded: true, value: null}],
        ['treats an empty response as an empty list', '', 1, {options: [], loaded: true, value: null}],
    ])('%s', (name, data, value, expected) => {
        expect(stateAfterLoad(data, value)).toEqual(expected)
    })
})

describe('stateAfterError()', () => {
    // A failed request (e.g. HTTP 500): no options, "No Results", disabled, and no stale value is saved.
    it('empties the options, marks them loaded and clears the value', () => {
        expect(stateAfterError()).toEqual({options: [], loaded: true, value: null})
    })

    it('leaves the field disabled', () => {
        const state = stateAfterError()
        expect(isDisabled({loaded: state.loaded, parentAttribute: 'company', parentValue: 3, optionsCount: state.options.length})).toBe(true)
    })

    it('makes fill() send an empty value', () => {
        expect(fillValue(stateAfterError().value)).toBe('')
    })

    it('returns a new options array every time', () => {
        expect(stateAfterError().options).not.toBe(stateAfterError().options)
    })
})

describe('initialValue()', () => {
    it.each([
        ['keeps a value', 5, 5],
        ['keeps a string', 'acme', 'acme'],
        ['keeps "0"', '0', '0'],
        ['turns null into ""', null, ''],
        ['turns undefined into ""', undefined, ''],
        ['keeps ""', '', ''],
        ['keeps 0', 0, 0],
        ['keeps false', false, false],
    ])('%s', (name, fieldValue, expected) => {
        expect(initialValue(fieldValue)).toBe(expected)
    })
})

describe('fillValue()', () => {
    it.each([
        ['sends a value', 5, 5],
        ['sends a string', 'acme', 'acme'],
        ['sends "0"', '0', '0'],
        // An empty selection is sent as ''; Laravel's ConvertEmptyStringsToNull turns it into null.
        ['sends "" for null', null, ''],
        ['sends "" for undefined', undefined, ''],
        ['sends "" for ""', '', ''],
        ['sends "" for []', [], ''],
        ['sends 0', 0, 0],
        ['sends false', false, false],
    ])('%s', (name, value, expected) => {
        expect(fillValue(value)).toBe(expected)
    })
})

// alexwenzel/nova-components#52: when the parent changes to an empty value, no request is made and
// the value is cleared as well. Before, only the options were emptied and fill() sent the stale value
// (a city without a state). 0 and false are real parent values and are followed by a request (#68).
// The immediate first call of the watcher is no change and keeps the value (edit form, saved value).
describe('valueAfterParentChange()', () => {
    it.each([
        ['clears the value when the parent changed to null', child, null, 'munich', false, null],
        ['clears the value when the parent changed to ""', child, '', 'munich', false, null],
        ['clears the value when the parent changed to undefined', child, undefined, 'munich', false, null],
        ['clears the value when the parent changed to []', child, [], 'munich', false, null],
        ['keeps the value when the parent changed to 0 (a request is made, #68)', child, 0, 'parent-1', false, 'parent-1'],
        ['keeps the value when the parent changed to false (a request is made, #68)', child, false, 'x', false, 'x'],
        ['keeps the value when the parent changed to a value (the request decides)', child, 'by', 'munich', false, 'munich'],
        ['keeps the value when the parent changed to "0" (a request is made)', child, '0', 'x', false, 'x'],
        ['keeps the value on the first call with an empty parent (form setup)', child, null, 'nuremberg', true, 'nuremberg'],
        ['keeps the value on the first call with undefined (second watched component)', child, undefined, 'nuremberg', true, 'nuremberg'],
        ['keeps the value on the first call with a parent value', child, 'by', 'nuremberg', true, 'nuremberg'],
    ])('%s', (name, field, parentValue, value, initial, expected) => {
        expect(valueAfterParentChange(field, parentValue, value, initial)).toBe(expected)
    })
})

// alexwenzel/nova-components#70: the parent field is searched below the field's own Vue parent first;
// if it is not there (e.g. the field sits in a DependencyContainer and its parent outside), the search
// moves up one ancestor at a time. The nearest match wins, so fields that worked before keep their parent.
describe('findWatchedComponents()', () => {
    // minimal vnode tree as utils.walk() reads it: a component vnode, or an array vnode (shapeFlag 16)
    const fieldVnode = (proxy) => ({component: {proxy, subTree: null}})
    const list = (...children) => ({shapeFlag: 16, children})
    const scope = (subTree, parent = null) => ({$: {subTree}, $parent: parent})

    const countryOutside = {field: {attribute: 'country'}, name: 'outside'}
    const countryInside = {field: {attribute: 'country'}, name: 'inside'}
    const other = {field: {attribute: 'other'}}

    it('finds the parent field below the own parent', () => {
        const form = scope(list(fieldVnode(countryOutside), fieldVnode(other)))
        expect(findWatchedComponents(form, 'country')).toEqual([countryOutside])
    })

    it('moves up when the own parent (a container) does not contain the parent field', () => {
        const form = scope(list(fieldVnode(countryOutside)))
        const container = scope(list(fieldVnode(other)), form)
        expect(findWatchedComponents(container, 'country')).toEqual([countryOutside])
    })

    it('prefers the nearest match (a parent field inside the same container)', () => {
        const form = scope(list(fieldVnode(countryOutside)))
        const container = scope(list(fieldVnode(countryInside)), form)
        expect(findWatchedComponents(container, 'country')).toEqual([countryInside])
    })

    it('returns every match of the nearest scope', () => {
        const twin = {field: {attribute: 'country'}, name: 'twin'}
        const form = scope(list(fieldVnode(countryOutside), fieldVnode(twin)))
        expect(findWatchedComponents(form, 'country')).toEqual([countryOutside, twin])
    })

    it('returns nothing when no ancestor contains the parent field', () => {
        const form = scope(list(fieldVnode(other)))
        const container = scope(list(), form)
        expect(findWatchedComponents(container, 'country')).toEqual([])
    })

    it('returns nothing without a parent attribute', () => {
        const form = scope(list(fieldVnode(countryOutside)))
        expect(findWatchedComponents(form, undefined)).toEqual([])
    })
})
