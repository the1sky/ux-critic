/** Platform-specific and context-aware adversarial UX torture playbooks. */
import { ProductContext } from "./models.js";
export interface PlaybookItem {
    id: string;
    stage: string;
    title: string;
    how: string;
    look_for: string;
}
export declare function buildPlaybook(context: ProductContext): PlaybookItem[];
