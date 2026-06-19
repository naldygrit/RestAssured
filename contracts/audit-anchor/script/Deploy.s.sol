// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {AuditAnchor} from "../src/AuditAnchor.sol";

/// @notice Deploys AuditAnchor with the authority set to the deployer wallet.
/// @dev    forge script script/Deploy.s.sol \
///           --rpc-url $L2_RPC_URL --private-key $L2_PRIVATE_KEY --broadcast
///         Falls back to local anvil when no L2 RPC/key is configured.
contract Deploy is Script {
    // Anvil default account #0 — local/testnet only, NEVER mainnet.
    uint256 internal constant ANVIL_KEY =
        0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;

    function run() external returns (AuditAnchor anchor) {
        uint256 pk = vm.envOr("L2_PRIVATE_KEY", ANVIL_KEY);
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
