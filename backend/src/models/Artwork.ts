import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { ReferenceLink, ReferenceLinkSchema } from './ReferenceLink';

export interface IArtwork extends Document {
  title: string;
  artist: string;
  year: number;
  imageUrl?: string;
  description?: string;
  periodId?: Types.ObjectId | null;
  references?: ReferenceLink[];
  createdAt?: Date;
  updatedAt?: Date;
}

const ArtworkSchema = new Schema<IArtwork>({
  title: { type: String, required: true, index: true },
  artist: { type: String, required: true, index: true },
  year: { type: Number, required: true, index: true },
  imageUrl: { type: String, default: '' },
  description: { type: String, default: '' },
  references: { type: [ReferenceLinkSchema], default: [] },
  periodId: { type: Schema.Types.ObjectId, ref: 'ArtPeriod', default: null }
}, { timestamps: true, collection: 'ArtWorks' });

const Artwork: Model<IArtwork> = mongoose.models.Artwork || mongoose.model<IArtwork>('Artwork', ArtworkSchema);
export default Artwork;
