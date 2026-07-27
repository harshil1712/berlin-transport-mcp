import { DynamicWorkerExecutor } from "@cloudflare/codemode";
import { openApiMcpServer } from "@cloudflare/codemode/mcp";
import type { RequestOptions } from "@cloudflare/codemode/mcp";
import { createMcpHandler } from "agents/mcp";

const API_ORIGIN = "https://v6.vbb.transport.rest";

const openApiSpec: Record<string, unknown> = {
	openapi: "3.0.3",
	info: {
		title: "VBB Berlin-Brandenburg Public Transport API",
		version: "6.0.0",
		description:
			"Focused subset of the VBB transport.rest API for searching locations, " +
			"querying departures at a stop, and planning journeys across " +
			"Berlin and Brandenburg.",
	},
	servers: [{ url: API_ORIGIN }],
	paths: {
		"/locations": {
			get: {
				operationId: "getLocations",
				summary: "Search for stops, stations, addresses, and POIs",
				description:
					"Returns locations matching the given query string. " +
					"Results can include stops, stations, addresses, and points of interest.",
				parameters: [
					{
						name: "query",
						in: "query",
						required: true,
						description: "Full-text search query, e.g. 'Alexanderplatz'.",
						schema: { type: "string", minLength: 1 },
					},
					{
						name: "results",
						in: "query",
						required: false,
						description: "Maximum number of results. Defaults to 10.",
						schema: { type: "integer", minimum: 1, maximum: 50 },
					},
					{
						name: "stops",
						in: "query",
						required: false,
						description: "Whether to include stops/stations. Defaults to true.",
						schema: { type: "boolean" },
					},
					{
						name: "addresses",
						in: "query",
						required: false,
						description: "Whether to include addresses. Defaults to true.",
						schema: { type: "boolean" },
					},
					{
						name: "poi",
						in: "query",
						required: false,
						description: "Whether to include points of interest. Defaults to true.",
						schema: { type: "boolean" },
					},
					{
						name: "linesOfStops",
						in: "query",
						required: false,
						description:
							"Whether to include the lines serving each stop. Defaults to false.",
						schema: { type: "boolean" },
					},
					{
						name: "language",
						in: "query",
						required: false,
						description: "IETF language tag for result formatting, e.g. 'en' or 'de'.",
						schema: { type: "string" },
					},
				],
				responses: {
					"200": {
						description: "Array of matching locations.",
						content: {
							"application/json": {
								schema: {
									type: "array",
									items: {
										type: "object",
										properties: {
											id: { type: "string" },
											name: { type: "string" },
											type: { type: "string" },
											location: {
												type: "object",
												properties: {
													type: { type: "string" },
													latitude: { type: "number" },
													longitude: { type: "number" },
													address: { type: "string" },
												},
											},
											products: { type: "object" },
											lines: {
												type: "array",
												items: { type: "object" },
											},
										},
									},
								},
							},
						},
					},
					"400": {
						description: "Bad request, e.g. missing or invalid query.",
					},
					"500": {
						description: "Internal server error.",
					},
				},
			},
		},
		"/stops/{id}/departures": {
			get: {
				operationId: "getDepartures",
				summary: "Get upcoming departures from a stop",
				description:
					"Returns departures from the stop identified by {id}. " +
					"Results are ordered by scheduled departure time and can be " +
					"filtered by direction, product, and line.",
				parameters: [
					{
						name: "id",
						in: "path",
						required: true,
						description: "Stop or station ID, e.g. '900000100003' for Alexanderplatz.",
						schema: { type: "string" },
					},
					{
						name: "when",
						in: "query",
						required: false,
						description:
							"Departure time as ISO 8601 string. Defaults to the current time.",
						schema: { type: "string", format: "date-time" },
					},
					{
						name: "direction",
						in: "query",
						required: false,
						description:
							"Filter departures by the ID of a stop the train/bus passes through.",
						schema: { type: "string" },
					},
					{
						name: "results",
						in: "query",
						required: false,
						description: "Maximum number of departures. Defaults to 10.",
						schema: { type: "integer", minimum: 1 },
					},
					{
						name: "duration",
						in: "query",
						required: false,
						description: "Time window in minutes from 'when'. Defaults to 10.",
						schema: { type: "integer", minimum: 1 },
					},
					{
						name: "products",
						in: "query",
						required: false,
						description:
							"Comma-separated list of product types to include " +
							"(e.g. 'bus,tram,subway').",
						schema: { type: "string" },
					},
					{
						name: "linesOfStops",
						in: "query",
						required: false,
						description: "Whether to include the lines serving the stop.",
						schema: { type: "boolean" },
					},
					{
						name: "remarks",
						in: "query",
						required: false,
						description: "Whether to include remarks and warnings.",
						schema: { type: "boolean" },
					},
					{
						name: "language",
						in: "query",
						required: false,
						description: "IETF language tag for result formatting.",
						schema: { type: "string" },
					},
				],
				responses: {
					"200": {
						description: "Object containing departures and optional remarks.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										departures: {
											type: "array",
											items: {
												type: "object",
												properties: {
													tripId: { type: "string" },
													stop: {
														type: "object",
														properties: {
															id: { type: "string" },
															name: { type: "string" },
														},
													},
													when: { type: "string", format: "date-time" },
													plannedWhen: {
														type: "string",
														format: "date-time",
													},
													delay: { type: ["integer", "null"] },
													platform: { type: ["string", "null"] },
													direction: { type: "string" },
													line: {
														type: "object",
														properties: {
															name: { type: "string" },
															product: { type: "string" },
															mode: { type: "string" },
														},
													},
													remarks: {
														type: "array",
														items: { type: "object" },
													},
												},
											},
										},
										remarks: {
											type: "array",
											items: { type: "object" },
										},
									},
								},
							},
						},
					},
					"400": {
						description: "Bad request, e.g. invalid stop ID.",
					},
					"404": {
						description: "Stop not found.",
					},
					"500": {
						description: "Internal server error.",
					},
				},
			},
		},
		"/journeys": {
			get: {
				operationId: "getJourneys",
				summary: "Plan a journey from A to B",
				description:
					"Returns journey options between an origin and a destination. " +
					"Origins and destinations can be specified by stop ID, " +
					"coordinates, or free-text query.",
				parameters: [
					{
						name: "from",
						in: "query",
						required: true,
						description:
							"Origin: a stop ID, coordinates as 'lat,lon', or a free-text query.",
						schema: { type: "string" },
					},
					{
						name: "to",
						in: "query",
						required: true,
						description:
							"Destination: a stop ID, coordinates as 'lat,lon', or a free-text query.",
						schema: { type: "string" },
					},
					{
						name: "departure",
						in: "query",
						required: false,
						description:
							"Departure time as ISO 8601. Mutually exclusive with 'arrival'.",
						schema: { type: "string", format: "date-time" },
					},
					{
						name: "arrival",
						in: "query",
						required: false,
						description:
							"Arrival time as ISO 8601. Mutually exclusive with 'departure'.",
						schema: { type: "string", format: "date-time" },
					},
					{
						name: "results",
						in: "query",
						required: false,
						description: "Maximum number of journey options. Defaults to 3.",
						schema: { type: "integer", minimum: 1, maximum: 10 },
					},
					{
						name: "transfers",
						in: "query",
						required: false,
						description: "Maximum number of transfers allowed. Defaults to -1 (any).",
						schema: { type: "integer" },
					},
					{
						name: "products",
						in: "query",
						required: false,
						description:
							"Comma-separated list of product types to use " +
							"(e.g. 'bus,tram,subway,suburban,regional,express').",
						schema: { type: "string" },
					},
					{
						name: "bike",
						in: "query",
						required: false,
						description: "Whether to allow taking a bicycle on the journey.",
						schema: { type: "boolean" },
					},
					{
						name: "walkingSpeed",
						in: "query",
						required: false,
						description:
							"Walking speed: 'slow', 'normal', or 'fast'. Defaults to 'normal'.",
						schema: { type: "string", enum: ["slow", "normal", "fast"] },
					},
					{
						name: "language",
						in: "query",
						required: false,
						description: "IETF language tag for result formatting.",
						schema: { type: "string" },
					},
				],
				responses: {
					"200": {
						description: "Object containing journey options.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										journeys: {
											type: "array",
											items: {
												type: "object",
												properties: {
													type: { type: "string" },
													legs: {
														type: "array",
														items: {
															type: "object",
															properties: {
																mode: { type: "string" },
																origin: {
																	type: "object",
																	properties: {
																		id: { type: "string" },
																		name: { type: "string" },
																	},
																},
																destination: {
																	type: "object",
																	properties: {
																		id: { type: "string" },
																		name: { type: "string" },
																	},
																},
																departure: {
																	type: "string",
																	format: "date-time",
																},
																arrival: {
																	type: "string",
																	format: "date-time",
																},
																line: {
																	type: "object",
																	properties: {
																		name: { type: "string" },
																		product: { type: "string" },
																	},
																},
																direction: { type: "string" },
															},
														},
													},
													departure: {
														type: "string",
														format: "date-time",
													},
													arrival: {
														type: "string",
														format: "date-time",
													},
													price: { type: "object" },
												},
											},
										},
									},
								},
							},
						},
					},
					"400": {
						description:
							"Bad request, e.g. missing from/to or mutually exclusive times.",
					},
					"404": {
						description: "Origin or destination could not be resolved.",
					},
					"500": {
						description: "Internal server error.",
					},
				},
			},
		},
	},
};

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const server = openApiMcpServer({
			spec: openApiSpec,
			executor: new DynamicWorkerExecutor({ loader: env.LOADER }),
			name: "berlin-transport",
			version: "1.0.0",
			request: async (options: RequestOptions) => {
				if (options.method !== "GET") {
					throw new Error(`Method ${options.method} is not allowed; only GET`);
				}

				if (!options.path.startsWith("/") || options.path.startsWith("//")) {
					throw new Error(`Path must start with a single slash: ${options.path}`);
				}

				const url = new URL(`${API_ORIGIN}${options.path}`);

				for (const [key, value] of Object.entries(options.query ?? {})) {
					if (value !== undefined) {
						url.searchParams.set(key, String(value));
					}
				}

				const response = await fetch(url, { method: "GET" });

				if (!response.ok) {
					throw new Error(
						`VBB API request to ${options.path} failed: ${response.status} ${response.statusText}`,
					);
				}

				const contentType = response.headers.get("Content-Type") ?? "";
				if (contentType.includes("application/json")) {
					return await response.json();
				}
				return await response.text();
			},
		});

		return createMcpHandler(server, { route: "/mcp" })(request, env, ctx);
	},
} satisfies ExportedHandler<Env>;
