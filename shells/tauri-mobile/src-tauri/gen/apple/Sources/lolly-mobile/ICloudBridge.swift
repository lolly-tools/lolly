// SPDX-License-Identifier: MPL-2.0
//
// Device sync through the person's own iCloud account, for src/icloud.rs.
//
// CloudKit's private database, not a file in iCloud Drive. A file arrives on a new phone
// some time after the app starts, and until then there is no telling "nothing is stored"
// from "not here yet", so the new phone would write over the older one's work. CloudKit
// asks the server: a missing record is really missing, and a save that names a change tag
// is refused by the server when another device saved first.
//
// Each stored copy is one record, named by its path, with the bytes in a CKAsset. Only
// this Apple Account can read the private database.
//
// Built only with the LOLLY_ICLOUD condition. Without the condition the app holds no
// CloudKit code at all, and answers "unsupported": App Review Guideline 2.3.1 allows no
// dormant feature, and CloudKit raises an exception in an app signed without the iCloud
// entitlement. The condition, the entitlement and LollyICloudContainer in Info.plist are
// added together (shells/tauri-mobile/README.md, "iCloud sync").

#if LOLLY_ICLOUD

import CloudKit
import Foundation

private struct ICloudRequest: Decodable {
    let op: String
    var name: String?
    var file: String?
    /// "any", "none" (only when nothing is stored) or "match" (only when `rev` still is).
    var when: String?
    var rev: String?
}

private struct ICloudMeta: Encodable {
    let rev: String
    let updatedAt: Double
    let size: Int64
}

private struct ICloudReply: Encodable {
    var status: String?
    var meta: ICloudMeta?
    var error: String?
}

private enum LollyICloud {
    static let recordType = "SyncObject"

    static func container() -> CKContainer? {
        guard let id = Bundle.main.object(forInfoDictionaryKey: "LollyICloudContainer") as? String,
            id.hasPrefix("iCloud.")
        else { return nil }
        return CKContainer(identifier: id)
    }

    /// A word src/icloud.rs and lib/icloud-sync.ts both know.
    static func word(for error: Error) -> String {
        guard let error = error as? CKError else { return "failed" }
        if error.code == .partialFailure, let inner = error.partialErrorsByItemID?.values.first {
            return word(for: inner)
        }
        switch error.code {
        case .serverRecordChanged: return "conflict"
        case .notAuthenticated: return "signed-out"
        case .managedAccountRestricted: return "restricted"
        case .accountTemporarilyUnavailable: return "busy"
        case .quotaExceeded: return "full"
        case .networkUnavailable, .networkFailure: return "offline"
        case .serviceUnavailable, .requestRateLimited, .zoneBusy: return "busy"
        case .limitExceeded: return "too-large"
        default: return "failed"
        }
    }

    static func meta(_ record: CKRecord) -> ICloudMeta {
        ICloudMeta(
            rev: record.recordChangeTag ?? "",
            updatedAt: (record.modificationDate ?? Date()).timeIntervalSince1970 * 1000,
            size: (record["size"] as? NSNumber)?.int64Value ?? 0)
    }

    /// The stored record, or nil when the server has none by that name.
    static func fetch(_ id: CKRecord.ID, in database: CKDatabase, keys: [CKRecord.FieldKey]?) async throws -> CKRecord? {
        let results = try await database.records(for: [id], desiredKeys: keys)
        switch results[id] {
        case .success(let record): return record
        case .failure(let error as CKError) where error.code == .unknownItem: return nil
        case .failure(let error): throw error
        case .none: return nil
        }
    }

    static func save(_ record: CKRecord, in database: CKDatabase, policy: CKModifyRecordsOperation.RecordSavePolicy) async throws -> CKRecord {
        let (saved, _) = try await database.modifyRecords(saving: [record], deleting: [], savePolicy: policy)
        guard let result = saved[record.recordID] else { throw CKError(.internalError) }
        return try result.get()
    }

    static func run(_ request: ICloudRequest) async -> ICloudReply {
        guard let container = container() else { return ICloudReply(status: "unsupported", error: "unsupported") }
        do {
            if request.op == "status" {
                switch try await container.accountStatus() {
                case .available: return ICloudReply(status: "ready")
                case .noAccount: return ICloudReply(status: "signed-out")
                case .restricted: return ICloudReply(status: "restricted")
                case .couldNotDetermine, .temporarilyUnavailable: return ICloudReply(status: "unavailable")
                @unknown default: return ICloudReply(status: "unavailable")
                }
            }
            if request.op == "account" {
                return ICloudReply(status: try await container.userRecordID().recordName)
            }
            guard let name = request.name, !name.isEmpty else { return ICloudReply(error: "failed") }
            let database = container.privateCloudDatabase
            let id = CKRecord.ID(recordName: name)
            switch request.op {
            case "head":
                return ICloudReply(meta: try await fetch(id, in: database, keys: ["size"]).map(meta))
            case "get":
                guard let file = request.file else { return ICloudReply(error: "failed") }
                guard let record = try await fetch(id, in: database, keys: nil) else { return ICloudReply() }
                // CloudKit's own copy is temporary, so the bytes move before this returns.
                guard let source = (record["body"] as? CKAsset)?.fileURL else { return ICloudReply(error: "failed") }
                let target = URL(fileURLWithPath: file)
                try? FileManager.default.removeItem(at: target)
                try FileManager.default.copyItem(at: source, to: target)
                return ICloudReply(meta: meta(record))
            case "put":
                guard let file = request.file else { return ICloudReply(error: "failed") }
                let record: CKRecord
                switch request.when {
                case "none":
                    record = CKRecord(recordType: recordType, recordID: id)
                case "match":
                    // The save below carries this record's tag, so a save from another
                    // device after this read is refused by the server as well.
                    guard let stored = try await fetch(id, in: database, keys: ["size"]), stored.recordChangeTag == request.rev
                    else { return ICloudReply(error: "conflict") }
                    record = stored
                default:
                    record = try await fetch(id, in: database, keys: ["size"]) ?? CKRecord(recordType: recordType, recordID: id)
                }
                let url = URL(fileURLWithPath: file)
                let size = try FileManager.default.attributesOfItem(atPath: file)[.size] as? NSNumber
                record["body"] = CKAsset(fileURL: url)
                record["size"] = size ?? 0
                let policy: CKModifyRecordsOperation.RecordSavePolicy = request.when == "any" ? .allKeys : .ifServerRecordUnchanged
                return ICloudReply(meta: meta(try await save(record, in: database, policy: policy)))
            case "remove":
                do { _ = try await database.deleteRecord(withID: id) } catch let error as CKError where error.code == .unknownItem {}
                return ICloudReply()
            default:
                return ICloudReply(error: "failed")
            }
        } catch {
            let reason = word(for: error)
            if request.op == "status" {
                return ICloudReply(status: reason == "signed-out" || reason == "restricted" ? reason : "unavailable")
            }
            return ICloudReply(error: reason)
        }
    }
}

/// Runs one request (JSON) and answers once with JSON. `done` takes back `context`.
@_cdecl("lolly_ios_icloud")
public func lollyIosICloud(
    _ json: UnsafePointer<UInt8>, _ length: Int, _ context: UnsafeMutableRawPointer,
    _ done: @escaping @convention(c) (UnsafeMutableRawPointer, UnsafePointer<UInt8>, Int) -> Void
) {
    let data = Data(bytes: json, count: length)
    let address = UInt(bitPattern: context)
    Task.detached {
        let reply: ICloudReply
        if let request = try? JSONDecoder().decode(ICloudRequest.self, from: data) {
            reply = await LollyICloud.run(request)
        } else {
            reply = ICloudReply(error: "failed")
        }
        let bytes = [UInt8]((try? JSONEncoder().encode(reply)) ?? Data("{\"error\":\"failed\"}".utf8))
        guard let context = UnsafeMutableRawPointer(bitPattern: address) else { return }
        bytes.withUnsafeBufferPointer { done(context, $0.baseAddress!, $0.count) }
    }
}

#else

import Foundation

@_cdecl("lolly_ios_icloud")
public func lollyIosICloud(
    _ json: UnsafePointer<UInt8>, _ length: Int, _ context: UnsafeMutableRawPointer,
    _ done: @escaping @convention(c) (UnsafeMutableRawPointer, UnsafePointer<UInt8>, Int) -> Void
) {
    let bytes = Array(#"{"status":"unsupported","error":"unsupported"}"#.utf8)
    bytes.withUnsafeBufferPointer { done(context, $0.baseAddress!, $0.count) }
}

#endif
