import {describe, expect, it} from 'vitest'
import {
    buildEndpoint,
    findWatchedComponents,
    fillValue,
    initialValue,
    isDisabled,
    isWatchingComponent,
    notWatching,
    parentValueFrom,
    shouldLoad,
    valueAfterLoad,
    valueAfterParentChange,
    watchAttribute,
} from '../../resources/js/ajax-select'

// These tests pin the CURRENT behaviour of FormField.vue (alexwenzel/nova-components#61).
// Cases marked "current behaviour" look like bugs; they are kept as they are until a fix ticket changes them.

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

describe('buildEndpoint()', () => {
    it.each([
        // [name, field, resourceName, resourceId, parentValue, expected]
        ['fills {resource-name} and {resource-id}', standalone, 'users', 5, null, '/api/users/5/options'],
        ['empties {resource-id} without an id (create form)', standalone, 'users', null, null, '/api/users//options'],
        ['empties {resource-id} for an undefined id', standalone, 'users', undefined, null, '/api/users//options'],
        ['empties {resource-id} for id 0', standalone, 'users', 0, null, '/api/users//options'],
        ['keeps a string id', standalone, 'users', '5', null, '/api/users/5/options'],
        ['fills the parent placeholder', child, 'users', null, 3, '/api/company/3/users'],
        ['fills a string parent value', child, 'users', null, 'acme', '/api/company/acme/users'],
        // current behaviour: the parent value 0 is falsy and becomes '' in the URL
        ['replaces parent value 0 with an empty string (current behaviour)', child, 'users', null, 0, '/api/company//users'],
        ['keeps parent value "0" (a non-empty string)', child, 'users', null, '0', '/api/company/0/users'],
        ['empties the parent placeholder for ""', child, 'users', null, '', '/api/company//users'],
        ['empties the parent placeholder for null', child, 'users', null, null, '/api/company//users'],
        ['empties the parent placeholder for undefined', child, 'users', null, undefined, '/api/company//users'],
        ['leaves a placeholder that is not the parent attribute', {endpoint: '/api/{country}/users', parent_attribute: 'company'}, 'users', null, 3, '/api/{country}/users'],
        ['leaves a parent-like placeholder without a parent', {endpoint: '/api/{company}/users'}, 'users', null, 3, '/api/{company}/users'],
        // current behaviour: without a parent, "{undefined}" is the placeholder that gets replaced
        ['replaces "{undefined}" without a parent (current behaviour)', {endpoint: '/api/{undefined}'}, 'users', null, null, '/api/'],
        ['replaces only the first occurrence of a placeholder', {endpoint: '/{company}/{company}', parent_attribute: 'company'}, 'users', null, 3, '/3/{company}'],
        ['fills all three placeholders', {endpoint: '/{resource-name}/{resource-id}/{company}', parent_attribute: 'company'}, 'orders', 9, 3, '/orders/9/3'],
        // current behaviour: an undefined resource name ends up as the text "undefined"
        ['writes "undefined" for a missing resource name (current behaviour)', standalone, undefined, 5, null, '/api/undefined/5/options'],
        ['does not encode the parent value', child, 'users', null, 'a b/c', '/api/company/a b/c/users'],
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
        // current behaviour: 0 != '' is false (loose), so a parent value 0 never loads
        ['does not load for parent value 0 (current behaviour)', child, 0, false],
        // current behaviour: '0' != '' is true, so the string '0' loads
        ['loads for parent value "0"', child, '0', true],
        ['does not load for ""', child, '', false],
        ['does not load for null', child, null, false],
        ['does not load for undefined', child, undefined, false],
        // current behaviour: false == '' (loose), a boolean parent false never loads
        ['does not load for false (current behaviour)', child, false, false],
        ['loads for true', child, true, true],
        // current behaviour: [] == '' (loose), an empty array never loads
        ['does not load for an empty array (current behaviour)', child, [], false],
        ['loads for parent_attribute null (treated as no parent)', {endpoint: '/x', parent_attribute: null}, null, true],
    ])('%s', (name, field, parentValue, expected) => {
        expect(shouldLoad(field, parentValue)).toBe(expected)
    })
})

describe('isDisabled()', () => {
    // Every combination of: loaded, parent field set, parent value null/undefined/set, options empty or not.
    const cases = []
    for (const loaded of [false, true]) {
        for (const parentAttribute of [undefined, 'company']) {
            for (const parentValue of [null, undefined, 3]) {
                for (const optionsCount of [0, 2]) {
                    // (loaded == false && (parentAttribute != undefined && parentValue == null)) || optionsCount == 0
                    const expected = optionsCount === 0
                        || (!loaded && parentAttribute !== undefined && (parentValue === null || parentValue === undefined))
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
        // current behaviour: parent value '' or 0 is not == null, so it does not disable on its own
        ['parent value "" does not disable by itself (current behaviour)', {loaded: false, parentAttribute: 'company', parentValue: '', optionsCount: 2}, false],
        ['parent value 0 does not disable by itself', {loaded: false, parentAttribute: 'company', parentValue: 0, optionsCount: 2}, false],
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
        ['keeps a string value that matches a number option (loose ==)', options, '1', '1'],
        ['keeps a number value that matches a string option (loose ==)', [{value: '1'}], 1, 1],
        ['drops a value that is not an option', options, 3, null],
        ['drops any value when there are no options', [], 1, null],
        ['drops "" (initial value) when no option matches', options, '', null],
        ['keeps null as null', options, null, null],
        // current behaviour: '' == 0 (loose), so an empty value "matches" an option with value 0
        ['keeps "" when an option has value 0 (current behaviour)', [{value: 0}], '', ''],
        // current behaviour: null == undefined (loose), an option without value keeps null
        ['keeps null when an option has no value', [{display: 'x'}], null, null],
        ['keeps undefined when an option has value null', [{value: null}], undefined, undefined],
    ])('%s', (name, opts, value, expected) => {
        expect(valueAfterLoad(opts, value)).toBe(expected)
    })

    it('returns the same object for a matching value', () => {
        const value = {toString: () => '1'}
        expect(valueAfterLoad([{value: '1'}], value)).toBe(value)
    })

    it('throws if the response is not an array (current behaviour, no guard)', () => {
        expect(() => valueAfterLoad({data: []}, 1)).toThrow(TypeError)
    })
})

describe('initialValue()', () => {
    it.each([
        ['keeps a value', 5, 5],
        ['keeps a string', 'acme', 'acme'],
        ['keeps "0"', '0', '0'],
        ['turns null into ""', null, ''],
        ['turns undefined into ""', undefined, ''],
        // current behaviour: a stored 0 is falsy and is replaced by ''
        ['turns 0 into "" (current behaviour)', 0, ''],
        // current behaviour: a stored false is replaced by ''
        ['turns false into "" (current behaviour)', false, ''],
    ])('%s', (name, fieldValue, expected) => {
        expect(initialValue(fieldValue)).toBe(expected)
    })
})

describe('fillValue()', () => {
    it.each([
        ['sends a value', 5, 5],
        ['sends a string', 'acme', 'acme'],
        ['sends "0"', '0', '0'],
        // current behaviour: an empty selection is sent as '' and not as null
        ['sends "" for null (current behaviour)', null, ''],
        ['sends "" for undefined', undefined, ''],
        ['sends "" for ""', '', ''],
        // current behaviour: a selected option with value 0 is sent as ''
        ['sends "" for 0 (current behaviour)', 0, ''],
    ])('%s', (name, value, expected) => {
        expect(fillValue(value)).toBe(expected)
    })
})

// alexwenzel/nova-components#52: when the parent changes to an empty value, no request is made and
// the value is cleared as well. Before, only the options were emptied and fill() sent the stale value
// (a city without a state). Same for the parent value 0, which shouldLoad() still treats as empty (#68).
// The immediate first call of the watcher is no change and keeps the value (edit form, saved value).
describe('valueAfterParentChange()', () => {
    it.each([
        ['clears the value when the parent changed to null', child, null, 'munich', false, null],
        ['clears the value when the parent changed to ""', child, '', 'munich', false, null],
        ['clears the value when the parent changed to undefined', child, undefined, 'munich', false, null],
        ['clears the value when the parent changed to 0 (no request, see #68)', child, 0, 'parent-1', false, null],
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
