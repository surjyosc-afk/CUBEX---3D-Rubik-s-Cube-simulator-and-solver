declare module 'cubejs/lib/solve' {}

declare module 'cubejs' {
  export default class Cube {
    static initSolver(): void;
    static fromString(str: string): Cube;
    static random(): Cube;
    static inverse(alg: string): string;
    constructor(other?: Cube | unknown);
    move(alg: string): Cube;
    randomize(): Cube;
    solve(maxDepth?: number): string;
    asString(): string;
    isSolved(): boolean;
    clone(): Cube;
  }
}
