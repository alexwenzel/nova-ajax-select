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
