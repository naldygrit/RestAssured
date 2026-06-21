// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title AuditAnchor
/// @notice Anchors RestAssured audit-log Merkle roots on an EVM L2 (Base) so the
///         succession audit trail is independently verifiable for the long term.
/// @dev    One record per anchor call: a 32-byte Merkle root + uint32 batch size.
///         Only the configured authority may write; records are append-only.
contract AuditAnchor {
    struct AnchorRecord {
        uint256 sequenceNumber;
        bytes32 merkleRoot;
        uint32 batchSize;
        uint64 anchoredAt;
        address submittedBy;
    }

    uint256 public sequenceNumber;
    mapping(uint256 => AnchorRecord) public records;
    address public immutable authority;

    event AuditAnchored(
        uint256 indexed sequenceNumber,
        bytes32 indexed merkleRoot,
        uint32 batchSize,
        uint64 anchoredAt,
        address submittedBy
    );

    error NotAuthority();
    error InvalidMerkleRoot();

    constructor(address _authority) {
        require(
            _authority != address(0),
            "AuditAnchor: authority cannot be zero address"
        );
        authority = _authority;
    }

    /// @notice Anchor a batch Merkle root. Returns the assigned sequence number.
    function anchorBatch(bytes32 merkleRoot, uint32 batchSize) external returns (uint256) {
        if (msg.sender != authority) revert NotAuthority();
        if (merkleRoot == bytes32(0)) revert InvalidMerkleRoot();

        uint256 seq = ++sequenceNumber;
        records[seq] = AnchorRecord({
            sequenceNumber: seq,
            merkleRoot: merkleRoot,
            batchSize: batchSize,
            anchoredAt: uint64(block.timestamp),
            submittedBy: msg.sender
        });

        emit AuditAnchored(seq, merkleRoot, batchSize, uint64(block.timestamp), msg.sender);

        return seq;
    }

    /// @notice Read a stored record by sequence number.
    function getRecord(uint256 seq) external view returns (AnchorRecord memory) {
        return records[seq];
    }

    /// @notice Verify a Merkle root matches the record at a given sequence number.
    function verifyBatch(uint256 seq, bytes32 merkleRoot) external view returns (bool) {
        return records[seq].merkleRoot == merkleRoot && merkleRoot != bytes32(0);
    }
}
