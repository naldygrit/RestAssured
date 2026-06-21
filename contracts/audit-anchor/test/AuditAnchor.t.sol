// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AuditAnchor} from "../src/AuditAnchor.sol";

contract AuditAnchorTest is Test {
    AuditAnchor internal anchor;
    address internal authority = address(0xA117);
    address internal stranger = address(0xBEEF);

    bytes32 internal constant ROOT_A = keccak256("root-a");
    bytes32 internal constant ROOT_B = keccak256("root-b");

    event AuditAnchored(
        uint256 indexed sequenceNumber,
        bytes32 indexed merkleRoot,
        uint32 batchSize,
        uint64 anchoredAt,
        address submittedBy
    );

    function setUp() public {
        vm.prank(authority);
        anchor = new AuditAnchor(authority);
    }

    function test_authoritySetInConstructor() public view {
        assertEq(anchor.authority(), authority);
    }

    function test_constructorRevertsOnZeroAuthority() public {
        vm.expectRevert("AuditAnchor: authority cannot be zero address");
        new AuditAnchor(address(0));
    }

    function test_sequenceNumberStartsAtZero() public view {
        assertEq(anchor.sequenceNumber(), 0);
    }

    function test_onlyAuthorityCanAnchor() public {
        vm.prank(stranger);
        vm.expectRevert(AuditAnchor.NotAuthority.selector);
        anchor.anchorBatch(ROOT_A, 10);
    }

    function test_zeroMerkleRootReverts() public {
        vm.prank(authority);
        vm.expectRevert(AuditAnchor.InvalidMerkleRoot.selector);
        anchor.anchorBatch(bytes32(0), 10);
    }

    function test_firstAnchorReturnsSeqOne() public {
        vm.prank(authority);
        uint256 seq = anchor.anchorBatch(ROOT_A, 10);
        assertEq(seq, 1);
        assertEq(anchor.sequenceNumber(), 1);
    }

    function test_anchorEmitsEvent() public {
        vm.expectEmit(true, true, false, true);
        emit AuditAnchored(1, ROOT_A, 42, uint64(block.timestamp), authority);
        vm.prank(authority);
        anchor.anchorBatch(ROOT_A, 42);
    }

    function test_getRecordReturnsStoredData() public {
        vm.prank(authority);
        anchor.anchorBatch(ROOT_A, 7);

        AuditAnchor.AnchorRecord memory rec = anchor.getRecord(1);
        assertEq(rec.sequenceNumber, 1);
        assertEq(rec.merkleRoot, ROOT_A);
        assertEq(rec.batchSize, 7);
        assertEq(rec.anchoredAt, uint64(block.timestamp));
        assertEq(rec.submittedBy, authority);
    }

    function test_verifyBatchTrueForCorrectRoot() public {
        vm.prank(authority);
        anchor.anchorBatch(ROOT_A, 7);
        assertTrue(anchor.verifyBatch(1, ROOT_A));
    }

    function test_verifyBatchFalseForWrongRoot() public {
        vm.prank(authority);
        anchor.anchorBatch(ROOT_A, 7);
        assertFalse(anchor.verifyBatch(1, ROOT_B));
    }

    function test_verifyBatchFalseForUnsetSeq() public view {
        // seq 0 (and any unanchored seq) has a zero root → always false.
        assertFalse(anchor.verifyBatch(0, bytes32(0)));
        assertFalse(anchor.verifyBatch(99, ROOT_A));
    }

    function test_multipleSequentialAnchorsIncrement() public {
        vm.startPrank(authority);
        uint256 s1 = anchor.anchorBatch(ROOT_A, 1);
        uint256 s2 = anchor.anchorBatch(ROOT_B, 2);
        uint256 s3 = anchor.anchorBatch(keccak256("root-c"), 3);
        vm.stopPrank();

        assertEq(s1, 1);
        assertEq(s2, 2);
        assertEq(s3, 3);
        assertEq(anchor.sequenceNumber(), 3);
        assertEq(anchor.getRecord(2).merkleRoot, ROOT_B);
        assertEq(anchor.getRecord(2).batchSize, 2);
    }
}
