import Foundation
import WebKit

final class BundledGameSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "scrappy"
    private static let host = "game"
    static let entryURL = URL(string: "\(scheme)://\(host)/index.html")!

    private let root: URL

    init(root: URL) {
        self.root = root.resolvingSymlinksInPath().standardizedFileURL
    }

    static func owns(_ url: URL?) -> Bool {
        guard let url else { return false }
        return url.scheme == scheme && url.host == host
            && url.port == nil && url.user == nil && url.password == nil
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, Self.owns(url) else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }

        let method = task.request.httpMethod ?? "GET"
        if method == "OPTIONS" {
            send(to: task, status: 204)
            return
        }
        guard method == "GET" || method == "HEAD" else {
            send(to: task, status: 405, headers: ["Allow": "GET, HEAD, OPTIONS"])
            return
        }

        let relativePath = url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let file = root.appendingPathComponent(relativePath).resolvingSymlinksInPath().standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"),
              let bytes = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            send(to: task, status: 404)
            return
        }

        var headers = [
            "Accept-Ranges": "bytes",
            "Cache-Control": "no-cache",
            "Content-Length": String(bytes.count),
            "Content-Type": Self.mimeType(for: file.pathExtension),
        ]
        if file.pathExtension == "html" {
            // All executable code, styles and media are bundled on the local game origin.
            headers["Content-Security-Policy"] =
                "default-src scrappy:; script-src scrappy:; style-src scrappy: 'unsafe-inline'; " +
                "connect-src scrappy:; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"
        }

        if method == "GET", let requestRange = task.request.value(forHTTPHeaderField: "Range") {
            guard let range = Self.byteRange(requestRange, length: bytes.count) else {
                send(to: task, status: 416, headers: ["Content-Range": "bytes */\(bytes.count)"])
                return
            }
            headers["Content-Range"] = "bytes \(range.lowerBound)-\(range.upperBound - 1)/\(bytes.count)"
            headers["Content-Length"] = String(range.count)
            send(to: task, status: 206, headers: headers, data: bytes.subdata(in: range))
            return
        }

        send(to: task, status: 200, headers: headers, data: method == "HEAD" ? nil : bytes)
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        // Responses are delivered synchronously from the packaged resources.
    }

    private static func byteRange(_ request: String, length: Int) -> Range<Int>? {
        guard length > 0, request.hasPrefix("bytes=") else { return nil }
        let pair = request.dropFirst(6).split(separator: "-", maxSplits: 1, omittingEmptySubsequences: false)
        guard pair.count == 2 else { return nil }
        if pair[0].isEmpty {
            guard let suffix = Int(pair[1]), suffix > 0 else { return nil }
            return max(0, length - suffix)..<length
        }
        guard let start = Int(pair[0]), start >= 0, start < length else { return nil }
        if pair[1].isEmpty { return start..<length }
        guard let end = Int(pair[1]), end >= start else { return nil }
        return start..<(min(end, length - 1) + 1)
    }

    private static func mimeType(for fileExtension: String) -> String {
        switch fileExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "json": return "application/json"
        case "webmanifest": return "application/manifest+json"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "svg": return "image/svg+xml"
        case "mp3": return "audio/mpeg"
        case "m4a", "mp4": return "audio/mp4"
        case "ogg": return "audio/ogg"
        case "wav": return "audio/wav"
        case "ttf": return "font/ttf"
        case "otf": return "font/otf"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        default: return "application/octet-stream"
        }
    }

    private func send(
        to task: WKURLSchemeTask,
        status: Int,
        headers: [String: String] = [:],
        data: Data? = nil
    ) {
        var fields = headers
        fields["Access-Control-Allow-Origin"] = "*"
        fields["Access-Control-Allow-Methods"] = "GET, HEAD, OPTIONS"
        fields["Access-Control-Allow-Headers"] = "Range"
        fields["Content-Length"] = fields["Content-Length"] ?? String(data?.count ?? 0)
        guard let url = task.request.url,
              let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: fields)
        else {
            task.didFailWithError(URLError(.badServerResponse))
            return
        }
        task.didReceive(response)
        if let data, !data.isEmpty {
            task.didReceive(data)
        }
        task.didFinish()
    }
}
