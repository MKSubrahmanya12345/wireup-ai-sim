// server/src/registry/schema.ts
// Mongoose schema for ComponentRegistryEntry.
// Mirrors shared/contracts.ts exactly — if the contract changes, update this too.

import { Schema, model, Document } from 'mongoose';
import type { ComponentRegistryEntry } from '../../../shared/contracts';

export type ComponentRegistryDocument = ComponentRegistryEntry & Document;

const PinDefinitionSchema = new Schema(
  {
    name:          { type: String, required: true },
    kind:          { type: String, enum: ['digital', 'pwm', 'i2c', 'spi'], required: true },
    positionLocal: { type: [Number], required: true, validate: (v: number[]) => v.length === 3 },
  },
  { _id: false }
);

const MountPointSchema = new Schema(
  {
    name:          { type: String, required: true },
    positionLocal: { type: [Number], required: true, validate: (v: number[]) => v.length === 3 },
    rotationLocal: { type: [Number], default: undefined, validate: (v: number[]) => v.length === 4 },
  },
  { _id: false }
);

const ComponentRegistrySchema = new Schema<ComponentRegistryDocument>(
  {
    componentId:  { type: String, required: true, unique: true, index: true },
    displayName:  { type: String, required: true },
    modelType:    { type: String, required: true },
    glbPath:      { type: String, required: true },
    pinout:       { type: [PinDefinitionSchema], required: true },
    specs:        { type: Map, of: Number, required: true },
    mountPoints:  { type: [MountPointSchema], default: undefined },
  },
  { timestamps: true }
);

export const ComponentRegistryModel = model<ComponentRegistryDocument>(
  'ComponentRegistry',
  ComponentRegistrySchema
);