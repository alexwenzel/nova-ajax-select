import {walk} from './utils'

// Pure logic of the ajax-select form field (FormField.vue), kept free of Vue and Nova so it can be unit tested.
// These functions reproduce the field's behaviour as it is, including its loose comparisons (== / !=)
// and truthiness checks. Changing them changes the field; see tests/js/ajax-select.test.js.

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
 * The URL the options are loaded from.
 */
export function buildEndpoint(field, resourceName, resourceId, parentValue) {
    return field.endpoint
        .replace('{resource-name}', resourceName)
        .replace('{resource-id}', resourceId ? resourceId : '')
        .replace('{' + field.parent_attribute + '}', parentValue ? parentValue : '')
}

/**
 * Whether the options are requested at all.
 */
export function shouldLoad(field, parentValue) {
    return notWatching(field) || (parentValue != null && parentValue != '')
}

/**
 * Whether the select is disabled. Note the precedence: (a && b) || c.
 */
export function isDisabled({loaded, parentAttribute, parentValue, optionsCount}) {
    return loaded == false && (parentAttribute != undefined && parentValue == null) || optionsCount == 0
}

/**
 * The field value after the options arrived: kept if an option matches it (loosely), otherwise null.
 */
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

export function valueAfterLoad(options, value) {
    let optionValueExists = false
    options.forEach(option => {
        if (option.value == value) {
            optionValueExists = true
        }
    })

    return optionValueExists == false ? null : value
}

/**
 * The value the field starts with.
 */
export function initialValue(fieldValue) {
    return fieldValue || ''
}

/**
 * The value sent to the server when the form is saved.
 */
export function fillValue(value) {
    return value || ''
}
