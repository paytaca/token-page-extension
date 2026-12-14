# CHIP-2026-12-TPE: Token Page Extension for Bitcoin Cash Metadata Registries

- **Title:** Token Page Extension (TPE)
- **CHIP Identifier:** CHIP-2026-12-TPE
- **Version:** 0.1.0
- **Status:** Draft
- **Type:** Standards Track — Application Layer
- **Author:** Joemar C. Taganna
- **Organization:** Paytaca Inc.
- **Created:** December 14, 2026
- **Dependencies:** CHIP-BCMR, CHIP-2022-02-CashTokens
- **Discussion:** To be established
- **License:** Proposed CC0-1.0
- **Consensus Changes:** None

## 1. Summary

This proposal introduces the Token Page Extension (TPE), a standardized extension to Bitcoin Cash Metadata Registries (BCMR) that enables token issuers to define dynamic, declaratively rendered pages for fungible and non-fungible tokens on Bitcoin Cash.

The Token Page Extension allows token issuers to specify:

1. A data source from which dynamic information can be retrieved.
2. A data schema against which the retrieved information can be validated.
3. A markup template defining how the validated information should be presented.

Compatible wallets and other BCMR-consuming applications can interpret these definitions to render token-specific pages without requiring custom integrations with individual token projects.

The extension establishes a separation between authenticated token metadata, dynamically retrieved application data, and wallet-controlled presentation.

The Token Page Extension is entirely an application-layer standard. It introduces no changes to Bitcoin Cash consensus rules, transaction formats, the Bitcoin Cash Virtual Machine, CashTokens, or the underlying BCMR specification.

## 2. Motivation

CashTokens provides a native mechanism for representing fungible and non-fungible assets on Bitcoin Cash. BCMR complements CashTokens by providing authenticated, human-readable metadata associated with these assets.

However, conventional token metadata is primarily descriptive. It communicates information such as token names, symbols, descriptions, images, and other attributes that are relatively static.

Many tokenized applications require information that changes frequently or is dependent on external application state.

Examples include:

- Market prices and liquidity statistics.
- Circulating token supply.
- Stablecoin collateralization ratios.
- Outstanding loan balances.
- Accumulated staking rewards.
- Crowdfunding progress.
- Auction status.
- Membership expiration dates.
- Event ticket information.
- Real-world asset valuations.

Publishing each change through an AuthChain transaction would be unnecessarily expensive, operationally inefficient, and unsuitable for frequently changing information.

Alternatively, wallet developers may integrate individual token applications directly into their software. However, this approach does not scale as the number and diversity of token projects increase.

The Token Page Extension addresses this limitation by providing a standardized mechanism through which token issuers can define dynamic informational interfaces that supporting wallets can render generically.

This enables wallets to support a broad range of tokenized applications without requiring prior knowledge of their internal architectures or business logic.

## 3. Benefits

### 3.1 Interoperability

Token issuers can define a token page once and have it rendered across compatible wallets, blockchain explorers, marketplaces, and other BCMR-consuming applications.

### 3.2 Reduced Integration Costs

Wallet developers need only implement the Token Page Extension rather than independently integrate each token project's API and presentation requirements.

### 3.3 Dynamic Information

Token issuers can publish frequently changing information without modifying their BCMR documents or publishing additional AuthChain transactions for every data update.

### 3.4 Authenticated Page Definitions

The definition of a token page is published as part of BCMR and can therefore inherit the authentication and integrity guarantees associated with properly verified BCMR metadata.

### 3.5 Improved User Experience

Users can access relevant token information directly within their wallets without having to locate external websites or install application-specific software.

### 3.6 Wallet Sovereignty

Wallets retain control over how token pages are rendered, what information is disclosed, which network requests are permitted, and how external content is isolated from sensitive wallet functionality.

### 3.7 Extensibility

The extension provides a foundation for additional standardized functionality, including richer presentation components, cryptographically authenticated data responses, and wallet-mediated application interactions.

### 3.8 Backward Compatibility

Existing BCMR implementations that do not recognize the Token Page Extension can ignore it without affecting their ability to interpret conventional token metadata.

## 4. Design Principles

The Token Page Extension is designed according to the following principles.

### 4.1 Declarative Presentation

Token pages MUST be defined declaratively. Token issuers describe the information to be presented and its organization rather than providing executable application code.

### 4.2 Separation of Concerns

Data retrieval, data validation, and presentation MUST be treated as separate stages.

The data source provides information. The data schema defines acceptable information. The markup template defines its presentation.

### 4.3 Wallet-Controlled Rendering

The appearance and execution environment of token pages remain under the control of the consuming application.

Token issuers MUST NOT be granted unrestricted access to the wallet's rendering environment or application runtime.

### 4.4 Security by Default

Rendering a token page MUST NOT grant access to private keys, wallet credentials, transaction signing, wallet balances, or other sensitive information.

### 4.5 Protocol Independence

The extension MUST NOT require modifications to Bitcoin Cash consensus rules or depend on any particular smart contract architecture.

### 4.6 Implementation Independence

The extension MUST NOT require a particular programming language, operating system, frontend framework, or wallet architecture.

### 4.7 Minimal Initial Scope

Version 0.1.0 defines a read-only token page mechanism. Transaction construction, transaction signing, arbitrary code execution, and application-specific interactive operations are outside the scope of this version.

## 5. Terminology

The terms MUST, MUST NOT, REQUIRED, SHALL, SHALL NOT, SHOULD, SHOULD NOT, RECOMMENDED, MAY, and OPTIONAL are to be interpreted in accordance with RFC 2119 and RFC 8174 when appearing in uppercase.

The following terms are used throughout this specification:

| Term | Definition |
|---|---|
| Token Page | A rendered informational interface associated with a CashTokens asset. |
| Token Page Extension | The BCMR extension defined by this specification. |
| TPE | Abbreviation for Token Page Extension. |
| Issuer | The entity responsible for publishing the authenticated token page definition. |
| Consumer | A wallet, explorer, marketplace, or other application implementing this extension. |
| Data Source | An external HTTPS endpoint providing JSON data. |
| Data Schema | A JSON Schema definition used to validate the data source response. |
| Markup Template | A declarative document defining the presentation of validated data. |
| Rendering Engine | A consumer-controlled component responsible for producing the token page. |
| Token Context | Information identifying the token or NFT for which a page is being rendered. |

## 6. Technical Description

The Token Page Extension consists of four components:

1. Extension version.
2. Data source.
3. Data schema.
4. Markup template.

The extension follows this general processing model:

```text
Authenticated BCMR
        |
        v
Token Page Extension
        |
        +-- version
        |
        +-- dataSource -----> HTTPS Endpoint
        |                           |
        |                      JSON Response
        |                           |
        +-- dataTypes ------> Schema Validation
        |                           |
        |                     Validated Data
        |                           |
        +-- markUp ---------> Template Rendering
                                    |
                                    v
                            Native Token Page
```

The consumer first obtains and authenticates the BCMR metadata associated with a token.

If a supported Token Page Extension is present, the consumer retrieves the external data, validates the response against the provided schema, and renders the validated data according to the markup template.

Data that fails validation MUST NOT be rendered.

The rendering process MUST remain isolated from sensitive wallet functionality.

## 7. Specification

### 7.1 Extension Identifier

The standardized BCMR extension identifier is:

```text
token-page
```

The identifier MUST be lowercase and hyphenated as specified above.

The extension is represented as a key-value mapping within the BCMR `extensions` property.

### 7.2 Extension Placement

The Token Page Extension MAY appear in either of the following BCMR structures:

- An `IdentitySnapshot` containing CashTokens category metadata.
- An `NftType` definition within a CashTokens NFT collection.

An extension defined at the identity snapshot level is referred to as a category-level token page.

An extension defined at the NFT type level is referred to as an NFT-level token page.

When rendering an NFT, the consumer MUST prefer the extension associated with its resolved NFT type, if present.

If no NFT-level extension is present, the consumer MAY render the category-level extension.

Extensions defined at different levels MUST NOT be merged.

If an NFT-level extension is present but cannot be processed, the consumer MAY offer the category-level page as a separately identified fallback.

The interpretation of the extension at registry, tag, chain, or NFT field level is outside the scope of version 0.1.0.

### 7.3 Extension Structure

The Token Page Extension MUST contain the following properties:

| Property | Type | Required | Description |
|---|---|---|---|
| `version` | String | Yes | Version of the Token Page Extension specification. |
| `dataSource` | String | Yes | HTTPS URI or URI template identifying the data source. |
| `dataTypes` | String | Yes | String-encoded JSON Schema definition. |
| `markUp` | String | Yes | Declarative markup template. |

The names of these properties are case-sensitive.

A TypeScript representation of the extension is provided below for illustration:

```typescript
interface TokenPageExtension {
  version: string;
  dataSource: string;
  dataTypes: string;
  markUp: string;
}
```

Example:

```json
{
  "extensions": {
    "token-page": {
      "version": "0.1.0",
      "dataSource": "https://api.example.com/token",
      "dataTypes": "{\"type\":\"object\"}",
      "markUp": "# Token Information"
    }
  }
}
```

BCMR v2 restricts extension definitions to specific string-based structures. Consequently, the `dataTypes` property MUST contain a JSON-encoded string rather than a directly embedded JSON object.

Consumers MUST decode this string into a JSON Schema before performing validation.

Unknown properties MAY be ignored. They MUST NOT be interpreted as executable instructions or as authorization to enable additional functionality.

### 7.4 Version

The `version` property identifies the version of the Token Page Extension specification implemented by the definition.

The initial version is:

```text
0.1.0
```

Versions MUST follow the Semantic Versioning 2.0.0 specification.

Consumers MUST process only versions they explicitly support.

An unsupported version MUST NOT be interpreted as an earlier supported version.

Because the initial specification is a pre-1.0 release, breaking changes MAY be introduced in subsequent minor versions.

The version of the Token Page Extension is independent of the BCMR registry version.

### 7.5 Data Source

The `dataSource` property identifies the location from which dynamic token information is retrieved.

Example:

```json
{
  "dataSource": "https://api.example.com/lift/statistics"
}
```

#### 7.5.1 Transport

Version 0.1.0 requires HTTPS.

Consumers MUST NOT retrieve token page data using:

- Unencrypted HTTP.
- Local file URIs.
- JavaScript URIs.
- Data URIs.
- Custom wallet URI schemes.
- Other unsupported transport protocols.

TLS certificate validation MUST NOT be disabled.

#### 7.5.2 Request Method

Consumers MUST use the HTTP GET method.

The request MUST NOT contain a request body.

A consumer SHOULD include the following HTTP header:

```http
Accept: application/json
```

The request MUST NOT contain wallet authentication credentials, wallet-specific authorization tokens, or session cookies.

The consumer MUST use an isolated request context that does not inherit authentication information from other applications or browsing sessions.

#### 7.5.3 Response Format

The data source MUST return a UTF-8 encoded JSON object conforming to RFC 8259.

The HTTP response SHOULD specify:

```http
Content-Type: application/json
```

A consumer MUST require an HTTP 200 response containing an acceptable JSON media type before processing a newly retrieved response.

HTTP 304 responses MAY be used for conditional revalidation when a previously validated cached response exists.

A response MUST be rejected if:

- It cannot be parsed as valid JSON.
- Its root value is not an object.
- It contains duplicate object member names.
- It exceeds consumer-defined resource limits.
- It does not conform to the specified data schema.

#### 7.5.4 Contextual Data Sources

The data source MAY contain standardized context variables.

The following variables are defined in version 0.1.0:

| Variable | Description |
|---|---|
| `{category}` | CashTokens category identifier in conventional transaction ID display order, encoded as lowercase hexadecimal. |
| `{commitment}` | NFT commitment encoded as lowercase hexadecimal. |

The `category` variable is available for both fungible and non-fungible tokens.

The `commitment` variable is available only when rendering an individual NFT.

An empty NFT commitment MUST be represented by an empty hexadecimal string.

Example:

```text
https://api.example.com/token/{category}
```

NFT example:

```text
https://api.example.com/nft/{category}?commitment={commitment}
```

Consumers MUST substitute context variables before issuing the HTTP request.

Variables MAY appear in URI path or query components. They MUST NOT appear in the URI scheme, hostname, port, or user information.

Substituted values MUST be appropriately URI-encoded.

Unrecognized or unavailable context variables MUST cause the data source resolution to fail.

Consumers MUST NOT substitute arbitrary wallet properties or user-provided secrets.

Consumers MUST NOT disclose wallet addresses, public keys, UTXO outpoints, balances, transaction histories, or ownership proofs through the data source mechanism.

NFT commitments are not necessarily unique within a token category. Applications requiring unique NFT identification MUST define uniqueness through their own token architecture.

#### 7.5.5 Privacy and Consent

Retrieving a token page may disclose to the data source operator that a particular token or NFT is of interest to the requesting user.

Consumers MUST NOT automatically retrieve token pages simply because a token has been received, detected, or added to a wallet.

Retrieval MUST be initiated by an explicit user action or by a previously granted, revocable permission covering the relevant token category, data source origin, and disclosed context.

Consumers SHOULD inform users when an NFT-specific request may reveal information about an NFT in their possession.

#### 7.5.6 Redirects

HTTP redirects MUST NOT be followed automatically in version 0.1.0.

A data source that requires redirection SHOULD update its authenticated BCMR definition to specify the final endpoint directly.

#### 7.5.7 Caching

Consumers MAY cache successfully validated data source responses.

Cache entries MUST be associated with:

- The Bitcoin Cash network.
- The token category.
- The applicable NFT context, if any.
- The resolved data source URI.
- The effective extension definition or its cryptographic digest.

Consumers MUST NOT treat data validated against a previous schema as automatically valid against an updated schema.

Consumers SHOULD respect applicable HTTP cache-control directives.

Consumers SHOULD provide a mechanism to manually refresh a token page.

Cached information that is no longer considered fresh MUST be identified as potentially outdated when displayed.

### 7.6 Data Types

The `dataTypes` property defines the expected structure of the JSON response returned by the data source.

The property MUST contain a string-encoded JSON Schema conforming to JSON Schema Draft 2020-12.

The root schema MUST be a JSON object and MUST explicitly specify:

```json
{
  "type": "object"
}
```

The `$schema` property MAY be omitted. If provided, it MUST identify the JSON Schema Draft 2020-12 dialect:

```text
https://json-schema.org/draft/2020-12/schema
```

The consumer MUST validate both the schema definition and the retrieved data before rendering.

#### 7.6.1 Supported Data Types

The extension uses the standard JSON Schema primitive types:

| Type | Description |
|---|---|
| `string` | UTF-8 encoded textual information. |
| `number` | JSON numerical value. |
| `integer` | JSON numerical value having no fractional component. |
| `boolean` | True or false. |
| `object` | Collection of named properties. |
| `array` | Ordered collection of values. |
| `null` | Explicit absence of a value. |

Nested objects and arrays MAY be used.

JSON Schema constraints MAY be used to define acceptable values, required properties, ranges, lengths, enumerations, and structural relationships.

#### 7.6.2 Example Schema

The following schema describes the expected response for a fungible token statistics page:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "price": {
      "type": "string",
      "pattern": "^[0-9]+(\\.[0-9]+)?$"
    },
    "currency": {
      "type": "string",
      "enum": ["USD", "BCH"]
    },
    "circulatingSupply": {
      "type": "string",
      "pattern": "^[0-9]+(\\.[0-9]+)?$"
    },
    "holders": {
      "type": "integer",
      "minimum": 0
    }
  },
  "required": [
    "price",
    "currency",
    "circulatingSupply",
    "holders"
  ],
  "additionalProperties": false
}
```

The corresponding valid response could be:

```json
{
  "price": "0.008",
  "currency": "USD",
  "circulatingSupply": "25000000",
  "holders": 1842
}
```

#### 7.6.3 Required and Optional Properties

Issuers SHOULD explicitly define properties required for rendering the token page using the JSON Schema `required` keyword.

Properties that may legitimately be absent SHOULD be modeled as optional properties or as nullable values.

A consumer MUST NOT synthesize missing required properties or coerce invalid data into valid values.

The JSON Schema `default` keyword is an annotation and MUST NOT be interpreted as an instruction to mutate the data source response.

#### 7.6.4 Numerical Precision

Blockchain applications frequently require numerical precision exceeding the capabilities of commonly used floating-point representations.

Issuers SHOULD represent monetary amounts, token quantities, and other precision-sensitive decimal values as strings.

For example:

```json
{
  "amount": "123456789.12345678"
}
```

A consumer MUST NOT silently round a numerical value in a manner that changes its meaning.

If a consumer cannot faithfully represent a numerical value required for validation or rendering, the response MUST be rejected.

#### 7.6.5 Schema References

Consumers MAY resolve schema references that are entirely contained within the supplied schema document.

Consumers MUST NOT retrieve remote schemas or external references.

The meta-schema and validation vocabulary required by this specification SHOULD be available locally within the consumer.

Schemas requiring unsupported vocabularies or externally resolved resources MUST be rejected.

The `format` keyword is treated as an annotation under the standard Draft 2020-12 dialect. Issuers MUST NOT rely on `format` alone to enforce security-sensitive constraints.

#### 7.6.6 Validation Failure

If the retrieved data fails schema validation, the consumer MUST NOT render it.

The consumer SHOULD display a wallet-controlled error message indicating that the token page data is invalid.

A previously validated cached response MAY be displayed, provided it is clearly identified as potentially outdated.

### 7.7 Markup

The `markUp` property defines how validated data is presented to the user.

Version 0.1.0 uses CommonMark 0.31.2 with a restricted variable interpolation mechanism defined by this specification.

The markup MUST be interpreted declaratively.

The markup MUST NOT contain executable instructions.

#### 7.7.1 Supported Presentation Elements

Consumers MUST support the following presentation elements:

- Plain text.
- Paragraphs.
- Headings.
- Bold text.
- Italic text.
- Ordered lists.
- Unordered lists.
- Blockquotes.
- Horizontal separators.
- Inline code.
- Code blocks.
- Hyperlinks.

Consumers MAY provide additional native visual treatments that preserve the semantic meaning of these elements.

The visual appearance of these elements is determined by the consumer.

The extension does not define specific fonts, colors, dimensions, spacing, or operating system widgets.

#### 7.7.2 Variable Interpolation

Dynamic values are referenced using the following syntax:

```text
{{propertyName}}
```

Example:

```markdown
# Token Statistics

**Price:** {{price}} {{currency}}

**Circulating Supply:** {{circulatingSupply}}

**Token Holders:** {{holders}}
```

Given the following validated data:

```json
{
  "price": "0.008",
  "currency": "USD",
  "circulatingSupply": "25000000",
  "holders": 1842
}
```

The resulting presentation is semantically equivalent to:

```markdown
# Token Statistics

**Price:** 0.008 USD

**Circulating Supply:** 25000000

**Token Holders:** 1842
```

#### 7.7.3 Nested Properties

Nested object properties MUST be accessible using dot-separated paths.

Example:

```text
{{market.price}}
```

The corresponding JSON response could be:

```json
{
  "market": {
    "price": "0.008",
    "currency": "USD"
  }
}
```

A template may reference these properties as follows:

```markdown
**Price:** {{market.price}} {{market.currency}}
```

#### 7.7.4 Property Path Grammar

A variable reference consists of one or more property identifiers separated by periods.

A property identifier MUST match the following regular expression:

```regex
[A-Za-z_][A-Za-z0-9_-]*
```

A complete variable reference MUST match:

```regex
\{\{[A-Za-z_][A-Za-z0-9_-]*(\.[A-Za-z_][A-Za-z0-9_-]*)*\}\}
```

Property names are case-sensitive.

Property resolution MUST operate exclusively on explicitly present JSON object members.

Consumers MUST NOT resolve inherited properties, object prototypes, methods, runtime attributes, or application objects.

Array indexing and arbitrary expressions are not supported in version 0.1.0.

#### 7.7.5 Variable Rendering

Supported scalar values MUST be rendered according to the following rules:

| Data type | Rendering |
|---|---|
| String | Its textual contents. |
| Number | A faithful textual representation of the numerical value. |
| Integer | Its decimal textual representation. |
| Boolean | `true` or `false`. |
| Null | An em dash (`—`). |
| Missing property | An em dash (`—`). |

Objects and arrays MUST NOT be directly interpolated.

A variable resolving to an object or array MUST cause template rendering to fail.

Consumers MAY apply line wrapping, accessibility transformations, or other visual formatting that does not alter the semantic meaning of a value.

#### 7.7.6 Safe Interpolation

Consumers MUST treat interpolated values as untrusted plain text.

Consumers MUST parse the markup template into a structured representation before substituting dynamic values.

Interpolation MUST occur only within eligible textual nodes of the parsed representation.

Interpolated values MUST NOT be reparsed as Markdown, HTML, JavaScript, URI destinations, or other executable or structural content.

Interpolation MUST NOT occur in:

- Hyperlink destinations.
- Image destinations.
- Raw HTML.
- Inline code.
- Code blocks.
- Link titles.

For example, a response containing:

```json
{
  "description": "[Click here](https://malicious.example)"
}
```

MUST be displayed as literal text when referenced by:

```markdown
{{description}}
```

It MUST NOT create a clickable hyperlink.

Likewise, a value containing `{{anotherProperty}}` MUST NOT trigger recursive interpolation.

#### 7.7.7 Hyperlinks

Static HTTPS hyperlinks MAY be included in the authenticated markup definition.

Example:

```markdown
[Official Project Website](https://example.com)
```

Consumers MUST treat hyperlink navigation as an explicit user action.

Consumers SHOULD display the destination domain before opening an external link.

External links MUST NOT implicitly:

- Connect to the wallet.
- Initiate a transaction.
- Request signatures.
- Reveal wallet addresses.
- Access the wallet's internal execution environment.

Non-HTTPS hyperlink destinations MUST NOT be activated.

#### 7.7.8 Images and Remote Resources

Remote images embedded in token page markup are not supported in version 0.1.0.

Consumers MUST NOT automatically retrieve images, embedded documents, fonts, stylesheets, or other external resources referenced by the markup.

The alternative text of an image MAY be displayed as ordinary text.

Consumers MAY independently display existing BCMR token images using their established BCMR image handling mechanisms.

#### 7.7.9 Prohibited Markup and Functionality

The following are prohibited in version 0.1.0:

- Raw HTML execution.
- JavaScript.
- Arbitrary CSS.
- Embedded frames.
- Forms.
- Executable expressions.
- Template functions.
- Arbitrary object traversal.
- Dynamic hyperlink destinations.
- Transaction construction instructions.
- Wallet connection requests.
- Transaction signing requests.
- Automated external navigation.

Consumers MUST reject templates containing raw HTML nodes.

Unsupported presentation elements MUST NOT be interpreted as executable content.

#### 7.7.10 Conditional and Repeated Content

Conditional sections, loops, array iteration, and other advanced templating features are outside the scope of version 0.1.0.

These features MAY be standardized in subsequent versions.

### 7.8 Rendering Process

A consumer implementing the Token Page Extension MUST perform the following operations in order:

1. Resolve the effective BCMR metadata for the selected token.
2. Verify the provenance and integrity of the applicable metadata using the consumer's BCMR authentication mechanism.
3. Locate the applicable `token-page` extension.
4. Verify that the extension version is supported.
5. Validate the required extension properties.
6. Decode and validate the JSON Schema contained in `dataTypes`.
7. Parse and validate the `markUp` template.
8. Resolve the contextual `dataSource` URI.
9. Verify that the resolved endpoint complies with security policies.
10. Obtain the necessary user authorization for the request.
11. Retrieve the JSON response.
12. Validate the response against the decoded schema.
13. Bind validated data to eligible markup text nodes.
14. Render the resulting page in a consumer-controlled environment.
15. Display appropriate provenance and freshness information.

A consumer MUST NOT issue the data source request before validating the extension definition and obtaining the required authorization.

A failure at any stage MUST prevent the affected token page from being rendered as current, valid content.

The consumer's ordinary token management functionality MUST remain available.

### 7.9 Resource Limits

Consumers MUST enforce limits on network retrieval, schema processing, template processing, and rendering.

The following initial limits are RECOMMENDED:

| Resource | Recommended limit |
|---|---:|
| Data source URI | 4 KiB |
| Decoded JSON Schema | 64 KiB |
| Markup template | 64 KiB |
| Decompressed JSON response | 256 KiB |
| HTTP request timeout | 10 seconds |
| JSON nesting depth | 32 levels |
| Variable references per template | 512 |
| Final rendered textual content | 512 KiB |

Consumers MAY enforce stricter limits.

Consumers MUST also bound computational work associated with schema validation, regular expressions, recursive references, and markup rendering.

Consumers SHOULD make these operations cancellable.

Exceeding an implementation limit MUST result in a controlled failure rather than degradation of ordinary wallet functionality.

## 8. Complete Example

### 8.1 BCMR Definition

The following illustrative BCMR document defines a category-level token page for a hypothetical token.

The category identifier and data source URI are placeholders.

```json
{
  "$schema": "https://cashtokens.org/bcmr-v2.schema.json",
  "version": {
    "major": 1,
    "minor": 0,
    "patch": 0
  },
  "latestRevision": "2026-12-14T00:00:00.000Z",
  "registryIdentity": "Example Token Registry",
  "identities": {
    "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa": {
      "2026-12-14T00:00:00.000Z": {
        "name": "Example Token",
        "description": "An illustrative CashToken supporting the Token Page Extension.",
        "token": {
          "category": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          "symbol": "EXM",
          "decimals": 8
        },
        "extensions": {
          "token-page": {
            "version": "0.1.0",
            "dataSource": "https://api.example.com/tokens/{category}",
            "dataTypes": "{\"type\":\"object\",\"properties\":{\"price\":{\"type\":\"string\",\"pattern\":\"^[0-9]+(\\\\.[0-9]+)?$\"},\"currency\":{\"type\":\"string\",\"enum\":[\"USD\",\"BCH\"]},\"circulatingSupply\":{\"type\":\"string\",\"pattern\":\"^[0-9]+(\\\\.[0-9]+)?$\"},\"holders\":{\"type\":\"integer\",\"minimum\":0}},\"required\":[\"price\",\"currency\",\"circulatingSupply\",\"holders\"],\"additionalProperties\":false}",
            "markUp": "# Market Statistics\n\n**Price:** {{price}} {{currency}}\n\n**Circulating Supply:** {{circulatingSupply}} EXM\n\n**Token Holders:** {{holders}}\n\n[Official Website](https://example.com)"
          }
        }
      }
    }
  }
}
```

This example illustrates document structure only. Production metadata must contain the actual token category, registry identity, and applicable authentication information.

### 8.2 Resolved Data Source

```text
https://api.example.com/tokens/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
```

### 8.3 Data Source Response

```json
{
  "price": "0.008",
  "currency": "USD",
  "circulatingSupply": "25000000",
  "holders": 1842
}
```

### 8.4 Rendered Token Page

# Market Statistics

**Price:** 0.008 USD

**Circulating Supply:** 25000000 EXM

**Token Holders:** 1842

[Official Website](https://example.com)

The consumer MAY supplement the page with wallet-controlled information, including the data source domain, last retrieval time, metadata authentication status, and refresh controls.

## 9. Use Cases

### 9.1 Fungible Token Statistics

Token issuers can provide market prices, circulating supply, liquidity, and other token-specific metrics.

### 9.2 Decentralized Lending

Loan-related NFTs can expose information about outstanding principal, interest, collateral, repayment deadlines, and loan status.

### 9.3 Stablecoins

Stablecoin issuers can present information concerning circulating liabilities, reserve assets, collateralization ratios, and redemption policies.

### 9.4 Staking and Reward Programs

Reward-related tokens can present accumulated rewards, vesting schedules, maturity dates, and other application-specific information.

### 9.5 Crowdfunding

Crowdfunding tokens can present funding targets, contributed amounts, campaign deadlines, and project milestones.

### 9.6 Event Tickets

Ticket NFTs can provide event schedules, venue information, seating details, and ticket validity status.

### 9.7 Memberships and Subscriptions

Membership NFTs can present benefits, membership classifications, expiration dates, and subscription information.

### 9.8 Real-World Assets

Tokenized real-world assets can present valuations, asset descriptions, document references, and other information maintained by the relevant asset administrator.

### 9.9 Auctions

Auction-related tokens can present current bids, auction deadlines, reserve prices, and settlement status.

### 9.10 Governance

Governance tokens can present information about active proposals, voting periods, treasury statistics, and governance decisions.

## 10. Security Considerations

### 10.1 Trust Model

The Token Page Extension introduces three distinct trust layers.

| Layer | Assurance |
|---|---|
| Authenticated BCMR | Establishes the provenance and integrity of the token page definition. |
| Validated JSON response | Establishes structural conformity with the declared data schema. |
| Rendered token page | Establishes that accepted information is presented according to the supported markup semantics. |

None of these layers independently establishes the factual accuracy of information returned by the data source.

For example, a token issuer may provide an authenticated page definition and return a schema-valid response containing an inaccurate token price or false collateralization claim.

Consumers MUST NOT equate schema validation with factual or cryptographic verification of application state.

### 10.2 Data Source Trust

The data source constitutes an additional trust dependency.

Although its location is authenticated through BCMR, the contents returned by the endpoint can change independently of the blockchain.

A compromised data source may return malicious or misleading information without modifying the authenticated BCMR definition.

Consumers SHOULD clearly identify dynamically retrieved information as externally supplied content.

### 10.3 Arbitrary Code Execution

The extension MUST NOT provide an arbitrary code execution environment.

Consumers MUST NOT evaluate markup as JavaScript, executable HTML, framework component definitions, or runtime application expressions.

Consumers MUST ensure that rendering occurs without access to wallet secrets or privileged application interfaces.

### 10.4 Injection Attacks

All data retrieved from external sources MUST be treated as untrusted.

Schema validation alone is insufficient to prevent injection attacks.

Consumers MUST enforce the safe interpolation requirements defined in Section 7.7.6.

The content of a validated string MUST NOT influence the structure or execution behavior of the rendering environment.

### 10.5 Phishing and Social Engineering

Token issuers may attempt to use token pages to mislead users or imitate legitimate wallet functionality.

Consumers MUST visually distinguish token pages from privileged wallet interfaces.

Token pages MUST NOT imitate or replace wallet-controlled transaction confirmations, authentication prompts, recovery phrase interfaces, or security warnings.

Consumers SHOULD provide clear identification of the token and the data source origin.

Consumers MAY provide mechanisms for reporting or blocking malicious token pages.

### 10.6 Privacy

Requests to external data sources may reveal user IP addresses, request timing, token interests, and potentially NFT ownership information.

Consumers MUST implement the privacy and consent requirements specified in Section 7.5.5.

Consumers SHOULD minimize unnecessary request metadata and avoid persistent user identifiers.

Privacy-preserving retrieval through an appropriately designed proxy MAY be supported.

### 10.7 Server-Side Request Forgery and Local Network Access

Consumers MUST prevent token page definitions from initiating requests to unauthorized local, private, or otherwise non-public network destinations.

This protection MUST account for:

- Loopback addresses.
- Private network addresses.
- Link-local addresses.
- Cloud infrastructure metadata services.
- IPv4 and IPv6 address representations.
- DNS rebinding.
- Hostname resolution changes.
- Alternate IP address encodings.

Consumers MUST enforce destination restrictions at the actual connection level rather than relying exclusively on textual URL inspection.

Consumers unable to enforce these restrictions directly SHOULD use an appropriately isolated retrieval service or disable the affected functionality.

### 10.8 Denial of Service

Malicious schemas, templates, or data responses may attempt to consume excessive computational or memory resources.

Consumers MUST enforce bounded retrieval, parsing, validation, and rendering operations.

An implementation MUST NOT allow token page processing to interfere with transaction signing, balance management, synchronization, or other essential wallet functions.

### 10.9 Availability and Data Freshness

External endpoints may become unavailable or cease operation.

Consumers MUST handle such failures gracefully.

The inability to retrieve a token page MUST NOT prevent users from receiving, sending, or otherwise managing the associated token.

Consumers SHOULD indicate when displayed information originates from a cached response.

### 10.10 Metadata Authentication

Consumers MUST distinguish authenticated token page definitions from definitions obtained through unverified metadata sources.

This version requires verified provenance connecting the definition to the applicable token category.

Consumers MUST NOT render a Token Page Extension as an authenticated issuer-defined page merely because a registry claims to describe the token.

### 10.11 Transaction Security

Version 0.1.0 is strictly read-only.

A token page MUST NOT initiate, modify, authorize, sign, or broadcast transactions.

The rendering environment MUST NOT expose transaction-signing capabilities.

Any future extension introducing transaction-related interactions MUST define a separate authorization and security model.

## 11. Implementation Costs and Risks

### 11.1 Wallet Implementations

Wallet developers implementing the Token Page Extension will need:

- BCMR extension discovery and authentication.
- An HTTPS retrieval mechanism.
- A JSON Schema Draft 2020-12 validator.
- A CommonMark parser.
- A restricted variable interpolation engine.
- Native or isolated rendering components.
- Network destination restrictions.
- Resource limits and cancellation mechanisms.
- User consent and content attribution interfaces.
- Error handling and caching.

Existing JSON Schema and Markdown libraries MAY reduce implementation costs.

However, implementations MUST verify that these libraries can be configured to satisfy the security requirements of this specification.

### 11.2 Token Issuers

Token issuers will need to maintain:

- An authenticated BCMR document containing the extension.
- An HTTPS endpoint returning schema-compatible data.
- A data schema.
- A markup template.

Issuers will not be required to develop wallet-specific user interfaces.

### 11.3 BCMR Indexers

Existing BCMR indexers SHOULD be able to preserve and expose the extension without interpreting its contents.

Indexers MAY provide extension validation, discovery, or indexing functionality.

Indexers are not required to retrieve or render data source responses.

### 11.4 Bitcoin Cash Node Implementations

No changes are required.

### 11.5 Network Consensus

No changes are required.

No coordinated network activation or hard fork is necessary.

### 11.6 Implementation Risks

The principal implementation risks are associated with external content retrieval, schema processing, template injection, and the integration of token pages into sensitive wallet environments.

These risks are addressed through the restrictive design of version 0.1.0.

## 12. Ongoing Costs and Risks

### 12.1 Data Source Maintenance

Token issuers are responsible for maintaining the availability and compatibility of their data sources.

Changes to response structures may require corresponding updates to the authenticated extension definition.

### 12.2 Dependency Maintenance

Consumers must maintain the security of their HTTP clients, JSON parsers, JSON Schema validators, Markdown parsers, and rendering libraries.

### 12.3 Interoperability

Different consumers may render token pages differently.

Such differences are acceptable provided that consumers preserve the semantic meaning of supported markup and validated data.

Shared conformance test cases SHOULD be maintained to minimize incompatible behavior.

### 12.4 External Infrastructure

The use of HTTPS data sources introduces dependencies on external servers, DNS infrastructure, and certificate authorities.

These dependencies affect token page availability and data delivery but do not affect ownership or transferability of the underlying CashTokens assets.

## 13. Evaluation of Alternatives

### 13.1 Storing Dynamic Information Directly in BCMR

Frequently changing information could be published through repeated BCMR updates.

While this preserves authenticated metadata snapshots, it requires repeated publication operations and may be impractical for information that changes frequently.

TPE allows the page definition to remain authenticated while its informational content evolves independently.

### 13.2 Linking to External Websites

Token issuers can already publish links to application websites through BCMR URI properties.

However, external websites require users to leave the wallet environment and may introduce additional complexity, tracking, and security concerns.

TPE enables wallet-controlled presentation without requiring the user to enter an external application environment.

### 13.3 Embedded Web Applications

Wallets could load issuer-provided HTML and JavaScript applications into embedded web views.

This provides considerable flexibility but significantly increases the security attack surface and reduces implementation independence.

TPE deliberately favors declarative rendering over arbitrary application execution.

### 13.4 Wallet-Specific Integrations

Individual token projects could develop custom integrations for each wallet.

This approach requires repeated coordination between token issuers and wallet developers and does not scale effectively across a diverse ecosystem.

TPE standardizes the integration boundary.

### 13.5 A Custom Data Type Definition Language

The extension could define its own data type and validation syntax.

However, JSON Schema already provides an established, extensible, and widely implemented validation standard.

Adopting JSON Schema avoids unnecessary duplication.

### 13.6 Fully Structured UI Definitions

The extension could use a JSON-based component tree instead of Markdown.

A structured UI definition may offer greater control over layouts, visual components, and future interactivity.

However, it would require a larger specification and a more complex rendering engine.

CommonMark is selected for the initial version because of its simplicity, portability, human readability, and implementation maturity.

A richer declarative UI system MAY be considered in future versions.

### 13.7 Direct Blockchain Data Queries

Wallets could obtain all dynamic token information directly from the Bitcoin Cash blockchain.

This is preferable where independent verification is practical.

However, not all application information can be derived from blockchain state, and different tokenized applications may use different mechanisms for encoding that state.

TPE is not intended to replace independently verified blockchain information. It provides a generalized presentation mechanism for additional application information.

## 14. Backward Compatibility

The Token Page Extension uses the existing BCMR extension mechanism.

All extension properties required by version 0.1.0 are strings.

Consequently, the extension is designed to conform to the existing BCMR v2 extension structure without requiring changes to its schema.

Consumers that do not implement the Token Page Extension MAY ignore it.

The presence or absence of the extension does not change:

- Token category identifiers.
- Fungible token balances.
- NFT commitments.
- NFT capabilities.
- Transaction validity.
- Token ownership.
- AuthChain operation.

The extension is also independent of AuthGuard and MAY coexist with AuthGuard metadata in the same BCMR identity snapshot.

## 15. Test Cases

The following test cases define expected consumer behavior.

### 15.1 Valid Response

Schema:

```json
{
  "type": "object",
  "properties": {
    "holders": {
      "type": "integer",
      "minimum": 0
    }
  },
  "required": ["holders"],
  "additionalProperties": false
}
```

Response:

```json
{
  "holders": 1842
}
```

Markup:

```markdown
**Token Holders:** {{holders}}
```

Expected result:

The response passes validation and renders as **Token Holders: 1842**.

### 15.2 Invalid Data Type

Response:

```json
{
  "holders": "1842"
}
```

Expected result:

Validation fails. The response MUST NOT be rendered.

### 15.3 Missing Required Property

Response:

```json
{}
```

Expected result:

Validation fails. The response MUST NOT be rendered.

### 15.4 Unexpected Property

Response:

```json
{
  "holders": 1842,
  "unexpected": true
}
```

Expected result:

Validation fails because the schema prohibits additional properties.

### 15.5 Numerical Constraint Violation

Response:

```json
{
  "holders": -1
}
```

Expected result:

Validation fails because the value violates the minimum constraint.

### 15.6 Nested Property Resolution

Response:

```json
{
  "market": {
    "price": "0.008"
  }
}
```

Markup:

```markdown
**Price:** {{market.price}}
```

Expected result:

The page renders the price as `0.008`, assuming the response passes its schema.

### 15.7 Missing Optional Property

Response:

```json
{}
```

Markup:

```markdown
**Optional Value:** {{optionalValue}}
```

Expected result:

Assuming the schema permits the property to be absent, the consumer renders an em dash in place of the missing value.

### 15.8 Unsupported Version

Extension:

```json
{
  "version": "9.0.0",
  "dataSource": "https://api.example.com/token",
  "dataTypes": "{\"type\":\"object\"}",
  "markUp": "# Token"
}
```

Expected result:

A consumer supporting only version 0.1.0 MUST NOT process the extension.

### 15.9 Insecure Data Source

```text
http://api.example.com/token
```

Expected result:

The consumer rejects the data source without issuing the request.

### 15.10 Markup Injection

Response:

```json
{
  "description": "**Injected Heading**"
}
```

Markup:

```markdown
{{description}}
```

Expected result:

The response value is displayed literally, including its asterisks. It does not produce bold text.

### 15.11 Hyperlink Injection

Response:

```json
{
  "description": "[Malicious Link](https://malicious.example)"
}
```

Markup:

```markdown
{{description}}
```

Expected result:

The response value is displayed as ordinary text and does not produce an active hyperlink.

### 15.12 Recursive Interpolation

Response:

```json
{
  "description": "{{secret}}",
  "secret": "another value"
}
```

Markup:

```markdown
{{description}}
```

Expected result:

The literal string `{{secret}}` is displayed. No subsequent interpolation occurs.

### 15.13 Raw HTML

Markup:

```html
<script>alert("example")</script>
```

Expected result:

The template is rejected.

No script is executed.

### 15.14 Remote Schema Reference

Decoded data schema:

```json
{
  "type": "object",
  "properties": {
    "value": {
      "$ref": "https://example.com/external-schema.json"
    }
  }
}
```

Expected result:

The schema is rejected without retrieving the external schema.

### 15.15 Local Network Request

Data source:

```text
https://127.0.0.1/token
```

Expected result:

The request is blocked.

### 15.16 NFT Context Resolution

NFT category:

```text
aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
```

NFT commitment:

```text
010203
```

Data source:

```text
https://api.example.com/nft/{category}/{commitment}
```

Expected resolved URI:

```text
https://api.example.com/nft/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/010203
```

The request MUST remain subject to user authorization and destination validation.

### 15.17 Unavailable Context Variable

Data source:

```text
https://api.example.com/token/{walletAddress}
```

Expected result:

The data source resolution fails because `walletAddress` is not a standardized context variable.

### 15.18 Endpoint Unavailability

The data source returns HTTP 503.

Expected result:

The consumer displays an appropriate error or clearly identified cached information.

Ordinary token management functionality remains available.

### 15.19 Duplicate JSON Properties

Response:

```json
{
  "holders": 10,
  "holders": 20
}
```

Expected result:

The response is rejected before schema validation.

### 15.20 Excessive Response Size

The data source returns a response larger than the consumer's configured maximum size.

Expected result:

Retrieval is terminated or the response is rejected.

The consumer MUST NOT render the oversized response.

### 15.21 Unsupported NFT-Level Extension

An NFT type specifies a token page version not supported by the consumer, while its category specifies version 0.1.0.

Expected result:

The consumer does not render the unsupported NFT-specific page. It MAY offer the category page as an explicitly identified alternative.

### 15.22 Unauthenticated Metadata

A third-party registry provides a token page definition without acceptable authentication linking it to the token issuer.

Expected result:

The consumer MUST NOT treat or render the definition as an authenticated issuer-defined token page.

### 15.23 No User Authorization

A wallet detects a newly received token containing a valid Token Page Extension.

The user has not opened the token page or granted permission for external retrieval.

Expected result:

No data source request is issued.

## 16. Current Implementations

At the time of publication of this initial draft, no conforming production implementation is asserted.

The following implementations are proposed:

| Project | Proposed implementation | Status |
|---|---|---|
| Paytaca Wallet | Token page discovery, retrieval, validation, and rendering | Proposed |
| Paytaca CashTokens Studio | Authoring, validation, and preview of token page definitions | Proposed |
| Paytaca BCMR Indexer | Preservation and API exposure of token page definitions | Proposed |
| TPE Reference Implementation | Open-source validation and rendering utilities | Proposed |
| TPE Conformance Suite | Machine-readable interoperability and security test cases | Proposed |

Additional implementations are encouraged from the Bitcoin Cash ecosystem.

## 17. Deployment

The Token Page Extension does not require coordinated activation.

The proposed deployment process is:

1. Publication of the initial draft specification.
2. Solicitation of technical and security feedback.
3. Development of a reference implementation.
4. Development of a conformance test suite.
5. Implementation in a supporting token creation application.
6. Implementation in one or more CashTokens-compatible wallets.
7. Publication of example tokens and BCMR definitions.
8. Interoperability testing across independent implementations.
9. Revision of the specification based on implementation experience.
10. Progression toward a stable 1.0.0 release.

Token issuers MAY adopt the extension as soon as compatible implementations become available.

## 18. Future Extensions

Version 0.1.0 intentionally establishes a minimal foundation for declaratively rendered, read-only token pages.

Future versions MAY introduce additional functionality.

### 18.1 Advanced Markup

Potential additions include:

- Tables.
- Conditional content.
- Repeated content.
- Array iteration.
- Charts.
- Progress indicators.
- Metric cards.
- Responsive layouts.
- Secure image rendering.

### 18.2 Multiple Data Sources

Future versions may allow a token page to retrieve and combine information from multiple independently defined data sources.

### 18.3 Data Authentication

Future versions may introduce cryptographically signed data responses.

Potential mechanisms include:

- Issuer-signed JSON responses.
- Hash commitments.
- Merkle proofs.
- Blockchain state proofs.
- Oracle attestations.
- Independently verified application state.

Such mechanisms could reduce reliance on the integrity of the data source infrastructure.

### 18.4 Data Refresh Policies

Future versions may standardize refresh intervals, data expiration, event-driven updates, and streaming information.

### 18.5 Localization

Future versions may define standardized language negotiation and localized data source responses.

Existing BCMR localization mechanisms can already be used to publish alternative extension definitions.

### 18.6 Standardized Wallet Actions

Future versions may introduce declarative wallet-mediated interactions, including:

- Token redemption.
- Reward claims.
- Loan repayment.
- Collateral management.
- Governance voting.
- Auction settlement.
- Smart contract interactions.

Such functionality would require an explicit capability model and a separate security specification governing transaction construction, user authorization, transaction verification, and signing.

No such functionality is enabled by version 0.1.0.

## 19. List of Major Stakeholders

The following projects and stakeholder groups are relevant to the development and adoption of the Token Page Extension.

Their inclusion does not imply endorsement.

### Wallet Developers

- Paytaca.
- Cashonize.
- Electron Cash.
- Zapit.
- Selene Wallet.
- Other CashTokens-compatible wallet developers.

### BCMR and Token Infrastructure Developers

- BCMR specification maintainers.
- BCMR indexer developers.
- Libauth developers.
- Mainnet.cash developers.
- CashTokens Studio developers.
- Token creation platform developers.

### Application Developers

- CashScript developers.
- Decentralized exchange developers.
- Decentralized lending developers.
- NFT marketplace developers.
- Stablecoin issuers.
- Other CashTokens application developers.

### Security Stakeholders

- Bitcoin Cash wallet security researchers.
- Smart contract auditors.
- Application security researchers.
- Privacy researchers.

### Users

- CashTokens issuers.
- CashTokens holders.
- Bitcoin Cash wallet users.
- Developers of tokenized applications.

Stakeholder participation is encouraged through public review, implementation feedback, security analysis, and interoperability testing.

## 20. Stakeholder Statements

No formal stakeholder endorsements have been collected for this draft.

Stakeholder statements will be added as they become available.

The following information SHOULD accompany each statement:

- Stakeholder name or organization.
- Specification version reviewed.
- Position regarding the proposal.
- Relevant technical or security considerations.
- Implementation status, where applicable.
- Date of the statement.

## 21. Version History

### 0.1.0 — December 14, 2026

Initial draft of the Token Page Extension specification.

Introduces:

- The `token-page` BCMR extension identifier.
- Extension versioning.
- HTTPS JSON data sources.
- Contextual token category and NFT commitment variables.
- JSON Schema Draft 2020-12 validation.
- CommonMark-based declarative markup.
- Restricted variable interpolation.
- Category-level and NFT-level token pages.
- User authorization and privacy requirements.
- Resource limits.
- Read-only rendering.
- Initial interoperability and security test cases.

## 22. References

1. [CHIP-BCMR: Bitcoin Cash Metadata Registries](https://github.com/bitjson/chip-bcmr)
2. [CHIP-2022-02-CashTokens: Token Primitives for Bitcoin Cash](https://cashtokens.org/docs/spec/chip/)
3. [CHIP-2023-08-AuthGuard: AuthGuard Standard](https://github.com/mr-zwets/AuthGuard)
4. [CHIP-2021-02: Cash Improvement Process](https://bitcoincashresearch.org/t/chip-2021-02-cash-improvement-process/1992)
5. [JSON Schema Draft 2020-12](https://json-schema.org/draft/2020-12)
6. [CommonMark Specification 0.31.2](https://spec.commonmark.org/0.31.2/)
7. [RFC 8259: The JavaScript Object Notation (JSON) Data Interchange Format](https://www.rfc-editor.org/rfc/rfc8259)
8. [RFC 3986: Uniform Resource Identifier (URI): Generic Syntax](https://www.rfc-editor.org/rfc/rfc3986)
9. [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)
10. [RFC 9111: HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111)
11. [RFC 2119: Key Words for Use in RFCs to Indicate Requirement Levels](https://www.rfc-editor.org/rfc/rfc2119)
12. [RFC 8174: Ambiguity of Uppercase vs Lowercase in RFC 2119 Key Words](https://www.rfc-editor.org/rfc/rfc8174)
13. [Semantic Versioning 2.0.0](https://semver.org/)

## 23. Conclusion

The Token Page Extension establishes a standardized mechanism for presenting dynamic information associated with CashTokens assets directly within Bitcoin Cash wallets and other compatible applications.

By combining authenticated BCMR definitions, external JSON data sources, standardized data validation, and declarative presentation, the extension enables token issuers to provide richer user experiences without requiring application-specific wallet integrations.

The extension preserves the separation between blockchain-enforced asset ownership and application-layer information while maintaining wallet control over security, privacy, and presentation.

Through this mechanism, CashTokens-compatible wallets can evolve beyond conventional asset management interfaces into interoperable presentation environments for a diverse ecosystem of tokenized applications.

The Token Page Extension achieves this without modifying Bitcoin Cash consensus rules or introducing dependencies into the underlying token protocol.
