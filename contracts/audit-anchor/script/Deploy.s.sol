// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {AuditAnchor} from "../src/AuditAnchor.sol";

/// @notice Deploys AuditAnchor with the authority set to the deployer wallet.
/// @dev    forge script script/Deploy.s.sol \
///           --rpc-url $L2_RPC_URL --private-key $L2_PRIVATE_KEY --broadcast
///         L2_PRIVATE_KEY MUST be exported — there is no fallback key.
contract Deploy is Script {
    function run() external returns (AuditAnchor anchor) {
        // vm.envOr with a fallback key is prohibited —
        // a missing L2_PRIVATE_KEY must be a hard failure,
        // not a silent fallback to the public Anvil key.
        uint256 pk = vm.envUint("L2_PRIVATE_KEY");

        // Reject deploying to any chain we don't explicitly recognise. Without
        // this, a misconfigured RPC could broadcast the IMMUTABLE contract to an
        // unintended network. 31337 = local Anvil; 84532/8453 = Base.
        require(
            block.chainid == 31_337 ||
            block.chainid == 84_532 || // Base Sepolia
            block.chainid == 8_453,    // Base mainnet
            "Deploy: unexpected chain ID"
        );

        // authority MUST be the wallet that will later call anchorBatch (the
        // sidecar's L2_PRIVATE_KEY). vm.addr(pk) derives exactly that address —
        // do not use msg.sender here, which is forge's default script sender.
        address authority = vm.addr(pk);

        vm.startBroadcast(pk);
        anchor = new AuditAnchor(authority);
        vm.stopBroadcast();

        console.log("AuditAnchor deployed at:", address(anchor));
        console.log("Authority:", authority);
    }
}
