// A small module used by index.ts to show `import type`, discriminated unions,
// and exhaustive matching across a file boundary.

export interface Circle {
  kind: "circle";
  radius: number;
}

export interface Rect {
  kind: "rect";
  width: number;
  height: number;
}

export interface Triangle {
  kind: "triangle";
  base: number;
  height: number;
}

export type Shape = Circle | Rect | Triangle;

export function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle":
      return Math.PI * shape.radius ** 2;
    case "rect":
      return shape.width * shape.height;
    case "triangle":
      return (shape.base * shape.height) / 2;
    default:
      return assertNever(shape);   // if a new kind is added to Shape and not handled, this line fails to compile
  }
}

export function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(value)}`);
}
