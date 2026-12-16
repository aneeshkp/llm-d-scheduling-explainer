# Picking a router setup: scheduling, profiles and flow control

A one-page guide to the four parts of the llm-d Router's Endpoint Picker that you configure: the request handler, flow control, the profile handler and scheduling profiles. It has a combination picker: choose your workload and goals and get the recommended combination, a sample `EndpointPickerConfig`, the reasons and what to watch for.

Live page: https://aneeshkp.github.io/llm-d-scheduling-explainer/

Part 4 of the **llm-d, explained** series:

1. [llm-d Router](https://aneeshkp.github.io/llm-d-router-explainer/)
2. [KV cache offloading](https://aneeshkp.github.io/kv-caching-offloading-explainer/)
3. [Batch Gateway](https://aneeshkp.github.io/llm-d-batch-gateway-explainer/)
4. Router setup (this page)
5. [Postgres, Redis and S3](https://aneeshkp.github.io/Transport-LLM-explainer-/)
6. [Models-as-a-Service](https://aneeshkp.github.io/maas-explainer/)

Researched against [llm-d/llm-d-router](https://github.com/llm-d/llm-d-router) v1.1.0 and the [llm-d guides](https://github.com/llm-d/llm-d/tree/main/guides), December 2026. Every config the picker can produce was checked with the v1.1.0 router's `--validate-config`.

## Build

The page is a single `index.html` built from `src/`:

```
python3 src/build.py   # writes index.html
python3 src/og.py      # writes og-image.png
```
