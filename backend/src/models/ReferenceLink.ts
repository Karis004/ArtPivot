import { Schema } from 'mongoose';

export interface ReferenceLink { label: string; url: string; }
export const ReferenceLinkSchema = new Schema<ReferenceLink>({
  label: { type: String, default: '' },
  url: { type: String, required: true },
}, { _id: false });
