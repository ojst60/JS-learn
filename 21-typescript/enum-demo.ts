// =====================================================================
// Non-erasable TypeScript syntax. Node's default type stripping rejects
// this file. Run it with:
//   node --experimental-transform-types 21-typescript/enum-demo.ts
// (or `npm run enum-demo` inside the folder)
// A bundler/tsc build handles all of it, which is why real projects rarely notice.
// =====================================================================

// Enums generate a runtime object
enum Direction { Up = "UP", Down = "DOWN" }
enum Flag { None = 0, Read = 1 << 0, Write = 1 << 1 }   // numeric enums get a reverse mapping too

// Namespaces with values generate an IIFE
namespace Geometry {
  export const origin = { x: 0, y: 0 };
  export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
}

// Parameter properties generate assignments in the constructor
class Point {
  constructor(public x: number, public readonly y: number) {}
}

console.log(Direction.Up, Flag.Read | Flag.Write, Flag[2]);          // UP 3 Write
console.log(Geometry.origin, Geometry.distance(Geometry.origin, { x: 3, y: 4 }));   // { x: 0, y: 0 } 5
console.log(new Point(1, 2));                                         // Point { x: 1, y: 2 }

// The modern alternative that IS erasable, used in index.ts:
const DirectionConst = { Up: "UP", Down: "DOWN" } as const;
type DirectionValue = (typeof DirectionConst)[keyof typeof DirectionConst];
const d: DirectionValue = DirectionConst.Down;
console.log(d);
