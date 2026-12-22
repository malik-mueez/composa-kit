export declare const FIELD_TYPES: readonly ["text", "email", "password", "number", "url", "tel", "textarea", "select", "checkbox", "date"];
export interface FormFieldSpec { name: string; label?: string; type?: string; required?: boolean; min?: number; max?: number; options?: string[]; placeholder?: string }
export declare function formCode(spec?: { fields?: FormFieldSpec[]; validation?: "zod" | "rules"; name?: string; submitLabel?: string }, pkg?: string): string;
