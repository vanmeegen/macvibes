import SchemaBuilder from '@pothos/core';
import { desc } from 'drizzle-orm';
import type { DrizzleD1Database } from 'drizzle-orm/d1';
import { GraphQLError } from 'graphql';
import { scores } from '../db/schema';
import type { Score } from '../db/schema';

export interface GraphQLContext {
  db: DrizzleD1Database;
}

const MAX_PLAYER_LENGTH = 40;
const MAX_POINTS = 1_000_000_000;

const builder = new SchemaBuilder<{ Context: GraphQLContext }>({});

const ScoreRef = builder.objectRef<Score>('Score');

ScoreRef.implement({
  fields: (t) => ({
    id: t.exposeInt('id'),
    player: t.exposeString('player'),
    points: t.exposeInt('points'),
    createdAt: t.exposeString('createdAt'),
  }),
});

builder.queryType({
  fields: (t) => ({
    topScores: t.field({
      type: [ScoreRef],
      args: {
        limit: t.arg.int({ required: false }),
      },
      resolve: (_root, args, { db }) => {
        const limit = Math.min(Math.max(args.limit ?? 10, 1), 100);
        return db.select().from(scores).orderBy(desc(scores.points)).limit(limit).all();
      },
    }),
  }),
});

builder.mutationType({
  fields: (t) => ({
    submitScore: t.field({
      type: ScoreRef,
      args: {
        player: t.arg.string({ required: true }),
        points: t.arg.int({ required: true }),
      },
      resolve: (_root, args, { db }) => {
        // Die API ist öffentlich — Eingaben daher immer serverseitig prüfen.
        const player = args.player.trim();
        if (player.length === 0 || player.length > MAX_PLAYER_LENGTH) {
          throw new GraphQLError(`Der Name muss 1–${MAX_PLAYER_LENGTH} Zeichen lang sein.`);
        }
        if (args.points < 0 || args.points > MAX_POINTS) {
          throw new GraphQLError('Die Punktzahl liegt außerhalb des erlaubten Bereichs.');
        }
        return db
          .insert(scores)
          .values({ player, points: args.points, createdAt: new Date().toISOString() })
          .returning()
          .get();
      },
    }),
  }),
});

export const schema = builder.toSchema();
