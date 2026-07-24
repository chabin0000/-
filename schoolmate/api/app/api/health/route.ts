import { json, options } from "../../../lib/http";

export function OPTIONS(request: Request) {
  return options(request);
}

export function GET(request: Request) {
  return json(request, { status: "ok", service: "SchoolMate API" });
}
