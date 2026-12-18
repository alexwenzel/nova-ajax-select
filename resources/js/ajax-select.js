import {walk} from './utils'

// Pure logic of the ajax-select form field (FormField.vue), kept free of Vue and Nova so it can be unit tested.
// Changing these functions changes the field; see tests/js/ajax-select.test.js.
//
// "Empty" means null, undefined, '' and [] (see isEmpty()). 0, '0' and false are real values: as the parent
// value, as an option value and as the stored value (alexwenzel/nova-components#68).

/**
 * Whether a value counts as empty: null, undefined, '' or []. 0, '0' and false are not empty.
 */
export function isEmpty(value) {
    return value === null
        || value === undefined
        || value === ''
        || (Array.isArray(value) && value.length === 0)
}

/**
 * The property of a watched parent component that holds its value.
 */
export function watchAttribute(component) {
    return component.field.component === 'belongs-to-field' ? 'selectedResource' : 'value'
}

/**
 * The parent value taken from a watched property (a BelongsTo field yields {value, display}).
 */
export function parentValueFrom(watchedValue, attribute) {
    return (watchedValue && attribute == 'selectedResource') ? watchedValue.value : watchedValue
}

/**
 * Whether a form component is the parent field this field watches.
 */
export function isWatchingComponent(component, parentAttribute) {
    return component.field !== undefined
        && component.field.attribute == parentAttribute
}

/**
 * The components of the parent field (alexwenzel/nova-components#70). Searches below the given scope
 * (the field's own Vue parent) and, if nothing matches there, below each further ancestor. The nearest
 * match wins: a field inside a DependencyContainer finds a parent field outside of it, while a parent
 * field inside the same container still takes precedence.
 */
export function findWatchedComponents(scope, parentAttribute) {
    if (!parentAttribute) {
        return []
    }

    for (let current = scope; current; current = current.$parent) {
        const found = []
        walk(current.$.subTree, (component) => {
            if (isWatchingComponent(component, parentAttribute)) {
                found.push(component)
            }
        })

        if (found.length) {
            return found
        }
    }

    return []
}

/**
 * Whether the field has no parent field.
 */
export function notWatching(field) {
    return field.parent_attribute == undefined
}

/**
 * Replaces every occurrence of a placeholder, literally (no regular expression).
 */
function replaceEvery(text, placeholder, replacement) {
    return text.split(placeholder).join(replacement)
}

/**
 * The URL the options are loaded from (alexwenzel/nova-components#71). Every occurrence of a placeholder
 * is replaced; an empty value becomes ''. {resource-name} and {resource-id} are inserted as they are (the id
 * 0 included), the parent value is URL-encoded (encodeURIComponent). Without a parent field there is no
 * parent placeholder, so "{undefined}" stays as it is.
 */
export function buildEndpoint(field, resourceName, resourceId, parentValue) {
    let url = field.endpoint
    url = replaceEvery(url, '{resource-name}', isEmpty(resourceName) ? '' : String(resourceName))
    url = replaceEvery(url, '{resource-id}', isEmpty(resourceId) ? '' : String(resourceId))

    if (!notWatching(field)) {
        url = replaceEvery(url, '{' + field.parent_attribute + '}', isEmpty(parentValue) ? '' : encodeURIComponent(String(parentValue)))
    }

    return url
}

/**
 * Whether the options are requested at all.
 */
export function shouldLoad(field, parentValue) {
    return notWatching(field) || !isEmpty(parentValue)
}

/**
 * Whether the select is disabled. Note the precedence: (a && b) || c.
 */
export function isDisabled({loaded, parentAttribute, parentValue, optionsCount}) {
    return loaded == false && (parentAttribute != undefined && isEmpty(parentValue)) || optionsCount == 0
}

/**
 * The value after the parent changed (alexwenzel/nova-components#52). If no request follows (empty
 * parent), the value is cleared, otherwise fill() would send a stale value, e.g. a city without a
 * state. If a request follows, valueAfterLoad() decides once the options are there.
 * The first, immediate call of the watcher is not a change and keeps the value: it runs while the
 * form is being set up (a saved value must survive it), and the plugin also watches a second
 * component per parent attribute that reports undefined once.
 */
export function valueAfterParentChange(field, parentValue, value, initial) {
    if (initial) {
        return value
    }

    return shouldLoad(field, parentValue) ? value : null
}

/**
 * The options from a response: the response itself if it is an array, otherwise an empty list
 * (alexwenzel/nova-components#69).
 */
export function optionsFrom(data) {
    return Array.isArray(data) ? data : []
}

/**
 * The field value after the options arrived: kept if an option has the same value as a string ('1' matches 1,
 * '' does not match 0), otherwise null. An empty value becomes null. A response that is not an array counts
 * as an empty list.
 */
export function valueAfterLoad(options, value) {
    if (isEmpty(value)) {
        return null
    }

    return optionsFrom(options).some(option => String(option.value) === String(value)) ? value : null
}

/**
 * The field state ({options, loaded, value}) after the options arrived.
 */
export function stateAfterLoad(data, value) {
    const options = optionsFrom(data)

    return {options, loaded: true, value: valueAfterLoad(options, value)}
}

/**
 * The field state ({options, loaded, value}) after the request failed (alexwenzel/nova-components#69): no
 * options, loaded, so the field shows "No Results" and is disabled, and the value is cleared, so no stale value
 * is saved. Nova shows its own error toast.
 */
export function stateAfterError() {
    return {options: [], loaded: true, value: null}
}

/**
 * The value the field starts with: the stored value, '' for null/undefined. 0 and false are kept.
 */
export function initialValue(fieldValue) {
    return fieldValue === null || fieldValue === undefined ? '' : fieldValue
}

/**
 * The value sent to the server when the form is saved: '' for an empty value (Laravel's
 * ConvertEmptyStringsToNull middleware turns it into null), otherwise the value, 0 and false included.
 */
export function fillValue(value) {
    return isEmpty(value) ? '' : value
}
