<template>
    <DefaultField :field="field" :errors="errors" :show-help-text="showHelpText">
        <template #field>
            <div class="flex relative w-full">

                <select v-model="value"
                        :id="field.attribute"
                        class="w-full block form-control form-select form-select-bordered"
                        :class="errorClasses"
                        :disabled="disabled">
                    <option :value="null" v-if="loaded && options.length">{{ __('Choose an option') }}</option>
                    <option :value="null" v-if="loaded && options.length == 0">{{ __('No Results') }}</option>
                    <option
                        :key="option.value"
                        :value="option.value"
                        v-for="option in options">
                        {{ option.display }}
                    </option>
                </select>
                <svg class="flex-shrink-0 pointer-events-none form-select-arrow" xmlns="http://www.w3.org/2000/svg"
                     width="10" height="6" viewBox="0 0 10 6">
                    <path class="fill-current"
                          d="M8.292893.292893c.390525-.390524 1.023689-.390524 1.414214 0 .390524.390525.390524 1.023689 0 1.414214l-4 4c-.390525.390524-1.023689.390524-1.414214 0l-4-4c-.390524-.390525-.390524-1.023689 0-1.414214.390525-.390524 1.023689-.390524 1.414214 0L5 3.585786 8.292893.292893z"></path>
                </svg>
            </div>
        </template>
    </DefaultField>
</template>

<script>
import {FormField, HandlesValidationErrors} from 'laravel-nova'
import {walk} from "../utils";
import {
    buildEndpoint,
    fillValue,
    initialValue,
    isDisabled,
    isWatchingComponent,
    notWatching,
    parentValueFrom,
    shouldLoad,
    stateAfterError,
    stateAfterLoad,
    valueAfterParentChange,
    watchAttribute,
} from "../ajax-select";

export default {
    mixins: [FormField, HandlesValidationErrors],

    props: ['resourceName', 'resourceId', 'field'],

    data() {
        return {
            options: [],
            loaded: false,
            parentValue: null
        }
    },

    mounted() {
        if (!this.parent_attribute) {
            this.updateOptions();
        }

        this.watchedComponents.forEach(component => {

            const attribute = watchAttribute(component)

            component.$watch(attribute, (value, oldValue) => {

                this.parentValue = parentValueFrom(value, attribute);
                // oldValue is undefined only on the immediate first call
                this.value = valueAfterParentChange(this.field, this.parentValue, this.value, oldValue === undefined);

                this.updateOptions();
            }, {immediate: true});
        });
    },

    computed: {
        watchedComponents() {
            if (!this.field.parent_attribute) {
                return [];
            }

            const children = [];
            walk(this.$parent.$.subTree, (item) =>{
                children.push(item);
            })

            return children.filter(component => {
                return this.isWatchingComponent(component);
            })
        },
        endpoint() {
            return buildEndpoint(this.field, this.resourceName, this.resourceId, this.parentValue)
        },
        empty() {
            return this.loaded && this.options.length == 0;
        },

        disabled() {
            return isDisabled({
                loaded: this.loaded,
                parentAttribute: this.field.parent_attribute,
                parentValue: this.parentValue,
                optionsCount: this.options.length,
            });
        }
    },

    methods: {
        setInitialValue() {
            this.value = initialValue(this.field.value)
        },

        fill(formData) {
            formData.append(this.field.attribute, fillValue(this.value))
        },

        updateOptions() {
            this.options = [];
            this.loaded = false;

            if (shouldLoad(this.field, this.parentValue)) {
                Nova.request().get(this.endpoint)
                    .then(response => {
                        this.applyState(stateAfterLoad(response.data, this.value));
                    })
                    .catch(() => {
                        // Nova shows its error toast; the field shows "No Results" and keeps no stale value.
                        this.applyState(stateAfterError());
                    })
            }
        },

        applyState(state) {
            this.options = state.options;
            this.loaded = state.loaded;
            this.value = state.value;
        },

        notWatching() {
            return notWatching(this.field);
        },

        isWatchingComponent(component) {
            return isWatchingComponent(component, this.field.parent_attribute);
        }
    },
}
</script>
