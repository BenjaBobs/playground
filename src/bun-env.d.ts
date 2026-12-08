/// <reference types="bun-types/devserver" />

// Keep assets local: bun-types/extensions also imports server globals.
declare module "*.css" {}

declare module "*.txt" {
  const contents: string;
  export default contents;
}
