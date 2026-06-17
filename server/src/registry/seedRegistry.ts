// server/src/registry/seedRegistry.ts
// Run once at boot (or as a standalone script) to upsert all BOM components.
// Uses updateOne + upsert so re-running is safe — existing entries are updated,
// not duplicated.
//
// Usage as standalone script:
//   MONGO_URI=mongodb://localhost:27017/wireup npx ts-node server/src/registry/seedRegistry.ts

import mongoose from 'mongoose';
import { ComponentRegistryModel } from './schema';
import { REGISTRY_SEED } from './registrySeed';

export async function seedRegistry(): Promise<void> {
  console.log(`[seedRegistry] Upserting ${REGISTRY_SEED.length} components...`);

  const results = await Promise.allSettled(
    REGISTRY_SEED.map(entry =>
      ComponentRegistryModel.updateOne(
        { componentId: entry.componentId },
        { $set: entry },
        { upsert: true }
      )
    )
  );

  let succeeded = 0;
  let failed = 0;

  results.forEach((result, idx) => {
    if (result.status === 'fulfilled') {
      succeeded++;
    } else {
      failed++;
      console.error(
        `[seedRegistry] Failed to upsert ${REGISTRY_SEED[idx].componentId}:`,
        result.reason
      );
    }
  });

  console.log(`[seedRegistry] Done — ${succeeded} upserted, ${failed} failed.`);

  if (failed > 0) {
    throw new Error(`[seedRegistry] ${failed} component(s) failed to upsert — check logs above.`);
  }
}

// ─── Standalone entry point ───────────────────────────────────────────────────
if (require.main === module) {
  const uri = process.env.MONGO_URI ?? 'mongodb://localhost:27017/wireup';

  mongoose
    .connect(uri)
    .then(() => seedRegistry())
    .then(() => mongoose.disconnect())
    .catch(err => {
      console.error('[seedRegistry] Fatal:', err);
      process.exit(1);
    });
}